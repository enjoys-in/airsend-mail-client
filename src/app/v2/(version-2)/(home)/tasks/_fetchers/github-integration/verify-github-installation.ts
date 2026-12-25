import { client } from "../../_packages/libs";
import type { InferRequestType, InferResponseType } from "hono";
import { HttpError } from "../../_lib/http-error";

export type VerifyGithubInstallationRequest = InferRequestType<
  (typeof client)["github-integration"]["verify"]["$post"]
>["json"];

export type VerifyGithubInstallationResponse = InferResponseType<
  (typeof client)["github-integration"]["verify"]["$post"],
  200
>;

async function verifyGithubInstallation(
  data: VerifyGithubInstallationRequest,
): Promise<VerifyGithubInstallationResponse> {
  const response = await client["github-integration"].verify.$post({
    json: data,
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  const result = await response.json();

  return result;
}

export default verifyGithubInstallation;
