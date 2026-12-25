import { redirect } from "next/navigation";

// Inside AirSend the user is already signed in, so there is no landing page: Files starts at the dashboard.
export default function FilesIndexPage() {
	redirect("/v2/files/dashboard");
}
