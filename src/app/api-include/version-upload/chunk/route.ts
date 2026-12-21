import { NextResponse, type NextRequest } from "next/server";
import fs from "fs/promises";
import path from "path";
import os from "os";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const chunk = formData.get("chunk") as File | null;
    const chunkIndex = formData.get("chunkIndex") as string | null;
    const uploadId = formData.get("uploadId") as string | null;

    if (!chunk || chunkIndex === null || !uploadId) {
      return NextResponse.json(
        { error: "Missing required chunk fields" },
        { status: 400 },
      );
    }

    // Use os.tmpdir() to store temporary chunks
    const tempDir = path.join(os.tmpdir(), "qbit-adp-uploads", uploadId);

    // Ensure the folder exists
    await fs.mkdir(tempDir, { recursive: true });

    const chunkPath = path.join(tempDir, `chunk-${chunkIndex}`);
    const buffer = Buffer.from(await chunk.arrayBuffer());

    // Write chunk buffer to temp file
    await fs.writeFile(chunkPath, buffer);

    return NextResponse.json({ success: true, chunkIndex });
  } catch (error: unknown) {
    console.error("Chunk upload error:", error);
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
