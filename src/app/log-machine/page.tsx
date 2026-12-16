"use client";

import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import DatePickerOne from "@/components/FormElements/DatePicker/DatePickerOne";
import { Input } from "@/components/Inputs/InputComponent";
import Table from "@/components/Tables/Table";
import { FilterByOutletContext } from "@/contexts/selectOutletContex";
import { GetWithToken, iResponse, PostWithToken } from "@/libs/FetchData";
import { ERoles } from "@/stores/authReducer";
import { RootState } from "@/stores/store";
import { MachineLogType } from "@/types/machineLogType";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import { AiOutlineLoading3Quarters } from "react-icons/ai";
import { HiDownload } from "react-icons/hi";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";

export default function LogMachine() {
  let startOfMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate(),
  );
  let endOfMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate() + 1,
  );

  endOfMonth.setHours(6, 59, 59, 0);
  const offsetInMinutes = 7 * 60;
  startOfMonth = new Date(startOfMonth.getTime() + offsetInMinutes * 60 * 1000);

  const [startDate, setStartDate] = useState<Date | string>(
    startOfMonth.toISOString().split(".")[0],
  );
  const [endDate, setEndDate] = useState<Date | string>(
    endOfMonth.toISOString().split(".")[0],
  );
  const [items, setItems] = useState<MachineLogType[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalData, setTotalData] = useState<number>(0);
  const [search, setSearch] = useState<string>("");
  const [fixValueSearch, setFixValueSearch] = useState<string>("");
  const [loadingSearch, setLoadingSearch] = useState<boolean>(false);
  const { auth, role } = useSelector((s: RootState) => s.auth);
  const [refresh, setRefresh] = useState<boolean>(false);
  const { selectedOutlets, defaultSelectedOutlet, modal } = useContext(
    FilterByOutletContext,
  );
  const [loadingDownload, setLodaingDownload] = useState<boolean>(false);
  const [loadingFinishId, setLoadingFinishId] = useState<string | null>(null);
  const isProvider = role.name === ERoles.PROVIDER;

  const router = useRouter();
  const paginationLimit = 50;

  useEffect(() => {
    async function GotLogMachine() {
      let urlwithQuery = `/api/machine/got-logs?page=${currentPage}&limit=${paginationLimit}`;
      if (fixValueSearch.trim().length >= 1) {
        urlwithQuery += `&search=${encodeURIComponent(fixValueSearch.trim())}`;
      }

      const res = await PostWithToken<iResponse<MachineLogType[]>>({
        router: router,
        url: urlwithQuery,
        token: `${auth.access_token}`,
        data: {
          outlet_ids:
            selectedOutlets.length >= 1
              ? selectedOutlets.map((o) => o.outlet_id)
              : defaultSelectedOutlet.map((o) => o.outlet_id),
          started_at: startDate,
          ended_at: endDate,
        },
      });
      if (res?.statusCode === 200) {
        setItems(res.data);
        setTotalData(res.total || 0);
      }
      setTimeout(() => {
        setLoadingSearch(false);
      }, 100);
    }
    if (!modal) GotLogMachine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentPage,
    fixValueSearch,
    refresh,
    auth.access_token,
    selectedOutlets,
    defaultSelectedOutlet,
    modal,
    startDate,
    endDate,
  ]);

  const handleSearch = () => {
    setItems([]);
    setLoadingSearch(true);
    setCurrentPage(1);
    if (search.trim().length === 0) {
      setFixValueSearch("");
      setRefresh((prev) => !prev);
    } else {
      setFixValueSearch(search.trim());
    }
  };

  async function DownloadXLXS() {
    setLodaingDownload(true);
    if (loadingDownload) return;

    const pad = (n: any) => n.toString().padStart(2, "0");
    const stdDate = new Date(startDate);
    const eDate = new Date(endDate);
    const _startedAt = `${stdDate.getFullYear()}-${pad(stdDate.getMonth() + 1)}-${pad(stdDate.getDate())} ${pad(stdDate.getHours())}:${pad(stdDate.getMinutes())}:${pad(stdDate.getSeconds())}`;
    const _endedAt = `${eDate.getFullYear()}-${pad(eDate.getMonth() + 1)}-${pad(eDate.getDate())} ${pad(eDate.getHours())}:${pad(eDate.getMinutes())}:${pad(eDate.getSeconds())}`;

    const res = await PostWithToken<iResponse<{ filename: string }>>({
      router: router,
      url: "/api/machine/logs/download",
      token: `${auth.access_token}`,
      data: {
        outlet_ids:
          selectedOutlets.length >= 1
            ? selectedOutlets.map((o) => o.outlet_id)
            : defaultSelectedOutlet.map((o) => o.outlet_id),
        started_at: _startedAt,
        ended_at: _endedAt,
      },
    });

    if (res.statusCode === 200) {
      const url = `${window.location.origin}/download/${res.data.filename}`;
      window.open(url, "_blank");
    }

    setTimeout(() => setLodaingDownload(false), 1000);
  }

  async function SetFinish(stageId: string) {
    if (loadingFinishId) return;
    if (!confirm("Set stage ini menjadi finished?")) return;
    setLoadingFinishId(stageId);

    const res = await PostWithToken<iResponse<any>>({
      router: router,
      url: "/api/machine/machine-stage/set-finished",
      token: `${auth.access_token}`,
      data: { stage_id: stageId },
    });

    if (res?.statusCode === 200) {
      toast.success("Berhasil set finish");
      setRefresh((r) => !r);
    } else {
      toast.error("Gagal set finish");
    }

    setLoadingFinishId(null);
  }

  return (
    <div className="min-h-screen">
      <Breadcrumb pageName={"Log Machine"} />
      <div className="mb-4 w-full rounded-t bg-white p-4 dark:bg-boxdark">
        <div className="flex flex-col items-center gap-4 md:flex-row">
          <DatePickerOne
            label={"Start"}
            defaultDate={new Date(startDate)}
            onChange={(val) => {
              setCurrentPage(1);
              setStartDate(val);
            }}
          />
          <DatePickerOne
            label={"End"}
            defaultDate={new Date(endDate)}
            onChange={(val) => {
              setCurrentPage(1);
              setEndDate(val);
            }}
          />
          <div className="w-full">
            <Input
              label={"Search Log"}
              name={"search"}
              id={"search"}
              value={search}
              onChange={(v) => setSearch(v)}
              error={null}
            />
          </div>
          <button
            onClick={handleSearch}
            className={`inline-flex w-full items-center justify-center rounded-md bg-black px-10 py-3 text-center
              font-medium text-white hover:bg-opacity-90 md:w-min lg:px-8 xl:px-10`}
          >
            {loadingSearch ? "Loading" : "Search"}
          </button>
          <button
            className={`font-edium inline-flex w-full items-center justify-center rounded-md bg-black px-10 py-3
                      text-center text-white hover:bg-opacity-90 md:w-min lg:px-8 xl:px-10`}
            onClick={DownloadXLXS}
          >
            {loadingDownload && (
              <AiOutlineLoading3Quarters size={23} className="animate-spin" />
            )}
            {!loadingDownload && <HiDownload size={23} />}
          </button>
        </div>
      </div>

      <Table
        colls={[
          "#",
          "invoice",
          "customer",
          "sku",
          "outlet",
          "machine",
          "status",
          "access by",
          "Status Machine",
          "Turn off by",
          "start at",
          "end at",
          "target",
          "real",
          ...(isProvider ? ["action"] : []),
        ]}
        currentPage={currentPage}
        totalItem={totalData}
        onPaginate={(page) => setCurrentPage(page)}
        showing={paginationLimit}
      >
        {items.map((i, k) => (
          <tr
            className="border-b bg-white hover:bg-gray-50 dark:border-gray-700
            dark:bg-gray-800 dark:hover:bg-gray-600"
            key={k}
          >
            <td className="whitespace-nowrap px-6 py-4">
              {(currentPage - 1) * 10 + (k + 1)}
            </td>
            <td className="whitespace-nowrap px-6 py-4 font-bold text-green-500">
              {i.order_item_stage == null && i.status == "ordered"
                ? "Request Extra"
                : i.status == "maintance" || i.status == "debugging"
                  ? "Maintenance"
                  : i.order_item_stage?.order_item?.order.invoice_id}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {i.order_item_stage == null && i.status == "ordered"
                ? "Request Extra"
                : i.status == "maintance" || i.status == "debugging"
                  ? "Maintenance"
                  : i.order_item_stage?.order_item?.order.customer.fullname}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {i.order_item_stage == null && i.status == "ordered"
                ? "Request Extra"
                : i.status == "maintance" || i.status == "debugging"
                  ? "Maintenance"
                  : i.order_item_stage?.order_item?.product_sku_name}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {i.machine.outlet?.name}
            </td>
            <td className="whitespace-nowrap px-6 py-4">{i.machine.name}</td>
            <td className="whitespace-nowrap px-6 py-4 uppercase">
              {i.status == "maintance" ? "MAINTENANCE" : i.status}
            </td>
            <td className="whitespace-nowrap px-6 py-4 uppercase">
              {i.accessed_by}
            </td>
            <td className="whitespace-nowrap px-6 py-4 uppercase">
              {i.order_item_stage?.status}
            </td>
            <td className="whitespace-nowrap px-6 py-4 uppercase">
              {" "}
              {i.order_item_stage?.status === "finished"
                ? i.turn_off_by_system
                  ? "Otomatis"
                  : "Manual"
                : "-"}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {new Date(i.created_at).toLocaleDateString("id", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {i.order_item_stage?.status === "finished"
                ? new Date(i.updated_at).toLocaleDateString("id", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })
                : "-"}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {i.duration} (minutes)
            </td>
            <td className="whitespace-nowrap px-6 py-4">
              {i.order_item_stage?.status === "finished"
                ? `${i.time_used} (minutes)`
                : "-"}
            </td>
            {isProvider && (
              <td className="whitespace-nowrap px-6 py-4">
                {i.order_item_stage?.status === "processing" ? (
                  <button
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-green-600 px-4 py-2 text-white hover:bg-opacity-90 disabled:opacity-60"
                    disabled={loadingFinishId !== null}
                    onClick={() => SetFinish(i.order_item_stage.id)}
                  >
                    {loadingFinishId === i.order_item_stage.id && (
                      <AiOutlineLoading3Quarters
                        size={16}
                        className="animate-spin"
                      />
                    )}
                    Finish
                  </button>
                ) : (
                  "-"
                )}
              </td>
            )}
          </tr>
        ))}
      </Table>
    </div>
  );
}
