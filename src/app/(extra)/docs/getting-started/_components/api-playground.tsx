"use client";

import { useState } from "react";
import axios from "axios";
import { Send } from "lucide-react";
import { toast as sonner } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/use-toast";
import { __config } from "@/constants/config";
import {
  DocsCodePanel,
  DocsCopyChip,
  DocsEndpointCard,
  DocsSection,
} from "../../_components/docs-kit";

const QUERY_PARAMS = [
  {
    name: "order_by",
    type: "string",
    description: (
      <>
        The field to order the results by. Use either{" "}
        <code className="rounded border border-black/[0.08] bg-[#f4f1f2] px-1 py-px font-mono text-[11px] dark:border-white/[0.1] dark:bg-white/[0.07]">
          ASC
        </code>{" "}
        or{" "}
        <code className="rounded border border-black/[0.08] bg-[#f4f1f2] px-1 py-px font-mono text-[11px] dark:border-white/[0.1] dark:bg-white/[0.07]">
          DEC
        </code>
      </>
    ),
  },
  {
    name: "limit",
    type: "number",
    description: "Limit the number of items to return.",
  },
  {
    name: "offset",
    type: "number",
    description: "Number of items to skip before starting to collect the result set.",
  },
  {
    name: "sort",
    type: "string",
    description: "Comma-separated list of attributes to sort by.",
  },
  {
    name: "start",
    type: "string",
    description: (
      <>
        A cursor for use in pagination.{" "}
        <code className="rounded border border-black/[0.08] bg-[#f4f1f2] px-1 py-px font-mono text-[11px] dark:border-white/[0.1] dark:bg-white/[0.07]">
          starting_after
        </code>{" "}
        is an object ID that defines your place in the list.
      </>
    ),
  },
  {
    name: "end",
    type: "string",
    description: (
      <>
        A cursor for use in pagination.{" "}
        <code className="rounded border border-black/[0.08] bg-[#f4f1f2] px-1 py-px font-mono text-[11px] dark:border-white/[0.1] dark:bg-white/[0.07]">
          ending_before
        </code>{" "}
        is an object ID that defines your place in the list.
      </>
    ),
  },
];

export default function ApiPlayground() {
  const [selectedValue, setSelectedValue] = useState({
    api_key: "",
    api_url: __config.APP.API_URL,
  });
  const [body, setBody] = useState({
    from: "",
    to: "",
    subject: "",
    html: "",
  });
  const [response, setResponse] = useState({
    "/client/get": {},
    "/client/send": {},
  });

  const handleBodyInputChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>
  ) => {
    const { name, value } = e.target;
    setBody((prevBody) => ({
      ...prevBody,
      [name]: value,
    }));
  };

  const fetchMails = async () => {
    try {
      const { data } = await axios.get(`${__config.APP.API_URL}/client/get`, {
        headers: {
          "x-api-key": selectedValue.api_key,
          "Content-Type": "application/json",
        },
        withCredentials: true,
      });
      if (!data.success) {
        throw new Error(data.message);
      }
      setResponse((prev) => ({ ...prev, ["/client/get"]: data }));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Request failed";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    }
  };

  const sendMails = async () => {
    try {
      const { data } = await axios.post(
        `${__config.APP.API_URL}/client/send`,
        body,
        {
          headers: {
            "x-api-key": selectedValue.api_key,
            "Content-Type": "application/json",
          },
          withCredentials: true,
        }
      );
      if (!data.success) {
        throw new Error(data.message);
      }
      setResponse((prev) => ({ ...prev, ["/client/send"]: data }));
    } catch (error: unknown) {
      const err = error as {
        message?: string;
        response?: { data?: { result?: string[] } };
      };
      if (err.message?.includes("422") && Array.isArray(err.response?.data?.result)) {
        err.response.data.result.forEach((item) => {
          sonner.error(item, {
            className: "bg-red-500 text-white",
          });
        });
        return;
      }
      toast({
        title: "Error",
        description: err.message || "Request failed",
        variant: "destructive",
      });
    }
  };

  const handleSendButton = (type: "get_mail" | "send_mail") => {
    if (type === "get_mail") fetchMails();
    else sendMails();
  };

  return (
    <div className="space-y-10">
      {/* Authorization / Credentials */}
      <DocsSection
        id="authorization"
        title="API Key"
        description="Please enter your API key (as_...) to get started."
      >
        <div className="rounded-2xl border border-black/[0.08] bg-white p-4 sm:p-5 dark:border-white/[0.09] dark:bg-[#111117]">
          <label
            htmlFor="docs-api-key"
            className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#827e85]"
          >
            x-api-key
          </label>
          <Input
            id="docs-api-key"
            type="text"
            placeholder="API Key"
            value={selectedValue.api_key}
            className="h-10 rounded-xl border-black/[0.1] bg-[#fafafa] font-mono text-sm focus-visible:ring-1 focus-visible:ring-[#0f0f10]/25 dark:border-white/[0.1] dark:bg-[#0d0d12] dark:focus-visible:ring-white/25"
            onChange={(e) =>
              setSelectedValue({ ...selectedValue, api_key: e.target.value })
            }
          />
        </div>
      </DocsSection>

      {/* Get Mails */}
      <DocsSection
        id="get-mails"
        title="Get Mails"
        badge="Upcoming"
        description="Get all users connected to your application"
      >
        <DocsEndpointCard
          method="GET"
          url={`${selectedValue.api_url}/client/get`}
          action={
            <button
              type="button"
              disabled
              className="inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-full bg-[#0f0f10]/40 px-4 text-xs font-medium text-white dark:bg-white/20 dark:text-white/60"
            >
              <Send className="size-3" />
              <span>Send</span>
            </button>
          }
        >
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-[0.06em] text-[#827e85]">
              Query
            </label>
            <Select>
              <SelectTrigger className="h-9 rounded-xl border-black/[0.1] bg-[#fafafa] text-xs dark:border-white/[0.1] dark:bg-[#0d0d12]">
                <SelectValue placeholder="Select query parameters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="limit">Limit</SelectItem>
                <SelectItem value="offset">Offset</SelectItem>
                <SelectItem value="sort">Sort</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div id="query-parameters" className="scroll-mt-20 space-y-3">
            <h3 className="text-sm font-semibold text-[#0f0f10] dark:text-white">
              Query Parameters
            </h3>
            <div className="overflow-x-auto rounded-xl border border-black/[0.07] dark:border-white/[0.08]">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#f4f1f2]/70 hover:bg-[#f4f1f2]/70 dark:bg-[#16161f] dark:hover:bg-[#16161f]">
                    <TableHead className="w-[120px] text-[11px] font-semibold uppercase tracking-[0.06em]">
                      Name
                    </TableHead>
                    <TableHead className="w-[100px] text-[11px] font-semibold uppercase tracking-[0.06em]">
                      Type
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold uppercase tracking-[0.06em]">
                      Description
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {QUERY_PARAMS.map((param) => (
                    <TableRow
                      key={param.name}
                      className="border-black/[0.06] dark:border-white/[0.07]"
                    >
                      <TableCell className="font-mono text-xs font-medium text-[#0f0f10] dark:text-white">
                        {param.name}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-[#6d55c7] dark:text-[#b2a1ff]">
                        {param.type}
                      </TableCell>
                      <TableCell className="text-xs font-normal leading-relaxed text-[#5f5d60] dark:text-[#a2a0a6]">
                        {param.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div
            id="realtime-sockets"
            className="flex scroll-mt-20 flex-col justify-between gap-3 rounded-xl border border-black/[0.07] bg-[#fafafa] p-3.5 sm:flex-row sm:items-center dark:border-white/[0.08] dark:bg-[#15151d]"
          >
            <span className="text-xs font-medium text-[#0f0f10] dark:text-white">
              Real-Time Mail Receiving Via Sockets
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <DocsCopyChip label="URL:" value="https://api.airsend.in/mail" />
              <DocsCopyChip label="Event:" value="@@NEW_MAIL_RECEIVED" />
            </div>
          </div>

          <DocsCodePanel
            title="Response"
            code={JSON.stringify(response["/client/get"], null, 2)}
          />
        </DocsEndpointCard>
      </DocsSection>

      {/* Send Mail */}
      <DocsSection
        id="send-mail"
        title="Send Mail"
        description="Send an email"
      >
        <DocsEndpointCard
          method="POST"
          url={`${selectedValue.api_url}/client/send`}
          action={
            <button
              type="button"
              onClick={() => handleSendButton("send_mail")}
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#0f0f10] px-4 text-xs font-medium text-white transition-colors hover:bg-[#26262a] dark:bg-[#f5f4f6] dark:text-[#0a0a0c] dark:hover:bg-white"
            >
              <Send className="size-3" />
              <span>Send</span>
            </button>
          }
        >
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-[0.06em] text-[#827e85]">
              Body
            </label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Input
                type="text"
                placeholder="Mail From"
                name="from"
                className="h-9 rounded-xl border-black/[0.1] bg-[#fafafa] text-xs dark:border-white/[0.1] dark:bg-[#0d0d12]"
                onChange={handleBodyInputChange}
              />
              <Input
                type="text"
                placeholder="Recipients (comma separated)"
                name="to"
                className="h-9 rounded-xl border-black/[0.1] bg-[#fafafa] text-xs dark:border-white/[0.1] dark:bg-[#0d0d12]"
                onChange={handleBodyInputChange}
              />
            </div>
            <Input
              type="text"
              placeholder="Subject"
              name="subject"
              className="h-9 rounded-xl border-black/[0.1] bg-[#fafafa] text-xs dark:border-white/[0.1] dark:bg-[#0d0d12]"
              onChange={handleBodyInputChange}
            />
            <Textarea
              rows={4}
              name="html"
              placeholder="Message..."
              className="rounded-xl border-black/[0.1] bg-[#fafafa] text-xs dark:border-white/[0.1] dark:bg-[#0d0d12]"
              onChange={handleBodyInputChange}
            />
          </div>

          <DocsCodePanel
            title="Response"
            code={JSON.stringify(response["/client/send"], null, 2)}
          />
        </DocsEndpointCard>
      </DocsSection>
    </div>
  );
}
