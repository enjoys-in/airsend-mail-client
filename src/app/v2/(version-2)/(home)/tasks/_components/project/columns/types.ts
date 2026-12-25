import type getColumns from "../../../_fetchers/column/get-columns";

export type ProjectColumn = Awaited<ReturnType<typeof getColumns>>[number];
