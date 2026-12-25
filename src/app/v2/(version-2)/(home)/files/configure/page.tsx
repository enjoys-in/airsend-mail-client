import { redirect } from "next/navigation";

export default function ConfigureIndexPage() {
	redirect("/v2/files/configure/storage");
}
