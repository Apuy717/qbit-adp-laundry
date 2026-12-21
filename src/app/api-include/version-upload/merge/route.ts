import { NextResponse, type NextRequest } from "next/server";
import fs from "fs/promises";
import path from "path";
import os from "os";
import crypto from "crypto";

// Background cleanup helper for stale directories (older than 24h)
async function cleanupOldUploads() {
  try {
    const baseUploadDir = path.join(os.tmpdir(), "qbit-adp-uploads");
    const dirs = await fs.readdir(baseUploadDir).catch(() => [] as string[]);
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours

    for (const dir of dirs) {
      const dirPath = path.join(baseUploadDir, dir);
      try {
        const stat = await fs.stat(dirPath);
        if (stat.isDirectory() && now - stat.mtime.getTime() > maxAge) {
          await fs.rm(dirPath, { recursive: true, force: true });
          console.log(`Cleaned up stale upload directory: ${dirPath}`);
        }
      } catch (statErr) {
        // Skip files/dirs we fail to read or stats on
      }
    }
  } catch (err) {
    console.error("Failed to cleanup old uploads:", err);
  }
}

export async function POST(request: NextRequest) {
  try {
    // Run background cleanup asynchronously
    cleanupOldUploads().catch((err) =>
      console.error("Cleanup background error:", err),
    );

    const formData = await request.formData();
    const uploadId = formData.get("uploadId") as string | null;
    const platform = formData.get("platform") as string | null;
    const version = formData.get("version") as string | null;
    const label = formData.get("label") as string | null;
    const description = formData.get("description") as string | null;
    const fileName = formData.get("fileName") as string | null;
    const totalChunksStr = formData.get("totalChunks") as string | null;
    const clientSha256 = formData.get("sha256") as string | null;
    const id = formData.get("id") as string | null;

    if (
      !uploadId ||
      !platform ||
      !version ||
      !label ||
      !description ||
      !totalChunksStr
    ) {
      return NextResponse.json(
        { error: "Missing required merge fields" },
        { status: 400 },
      );
    }

    const totalChunks = parseInt(totalChunksStr, 10);
    if (isNaN(totalChunks) || totalChunks <= 0) {
      return NextResponse.json(
        { error: "Invalid total chunks value" },
        { status: 400 },
      );
    }

    const tempDir = path.join(os.tmpdir(), "qbit-adp-uploads", uploadId);

    // 1. Verify completeness: Check that all chunk files exist before merging
    for (let i = 0; i < totalChunks; i++) {
      const chunkPath = path.join(tempDir, `chunk-${i}`);
      try {
        await fs.access(chunkPath);
      } catch {
        return NextResponse.json(
          {
            error: `Verification failed: missing chunk ${i + 1} of ${totalChunks}`,
          },
          { status: 400 },
        );
      }
    }

    const mergedPath = path.join(tempDir, fileName || "upload.apk");
    const hash = crypto.createHash("sha256");

    // 2. Stream-merge chunks and compute hash on-the-fly
    let fd;
    try {
      fd = await fs.open(mergedPath, "w");
      for (let i = 0; i < totalChunks; i++) {
        const chunkPath = path.join(tempDir, `chunk-${i}`);
        const chunkBuffer = await fs.readFile(chunkPath);
        hash.update(chunkBuffer);
        await fd.write(chunkBuffer);
      }
    } finally {
      if (fd) {
        await fd.close();
      }
    }

    // 3. Verify integrity against frontend hash
    const computedHash = hash.digest("hex");
    if (clientSha256 && computedHash !== clientSha256) {
      // Remove temporary file as it is corrupted
      await fs.rm(mergedPath, { force: true }).catch(() => {});
      return NextResponse.json(
        {
          error: `Integrity check failed: Checksum mismatch (client: ${clientSha256}, server: ${computedHash})`,
        },
        { status: 400 },
      );
    }

    // Forward the file to backend API
    const apiDomain = process.env.NEXT_PUBLIC_API_DOMAIN;
    if (!apiDomain) {
      return NextResponse.json(
        { error: "Backend API domain is not configured" },
        { status: 500 },
      );
    }

    // Retrieve file as a blob
    const fileBuffer = await fs.readFile(mergedPath);
    const fileBlob = new Blob([fileBuffer]);

    const finalFormData = new FormData();
    if (id) {
      finalFormData.append("id", id);
    }
    finalFormData.append("platform", platform);
    finalFormData.append("version", version);
    finalFormData.append("label", label);
    finalFormData.append("description", description);
    finalFormData.append("apk", fileBlob, fileName || "upload.apk");

    const authHeader = request.headers.get("authorization") || "";
    const backendUrl = `${apiDomain}/api/version/create-update`;

    const res = await fetch(backendUrl, {
      method: "POST",
      headers: {
        Accept: "*/*",
        Authorization: authHeader,
      },
      body: finalFormData,
    });

    // Cleanup the upload ID temp folder in the background
    fs.rm(tempDir, { recursive: true, force: true }).catch((err) => {
      console.error(`Failed to clean up temp dir ${tempDir}:`, err);
    });

    if (!res.ok) {
      const errorText = await res.text();
      return NextResponse.json(
        { error: `Backend API responded with ${res.status}: ${errorText}` },
        { status: res.status },
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const json = await res.json();
      return NextResponse.json(json);
    } else {
      return NextResponse.json({ success: true });
    }
  } catch (error: unknown) {
    console.error("Merge/forward error:", error);
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
