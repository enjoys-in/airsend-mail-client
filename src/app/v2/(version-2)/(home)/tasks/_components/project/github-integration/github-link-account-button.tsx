import { useTranslation } from "react-i18next";
import { GithubIcon } from "../../icons/github-icon";
import { useLinkGithubAccount } from "./use-link-github-account";
import { Button } from "../../ui/button";

export function GithubLinkAccountButton() {
  const { t } = useTranslation();
  const { link, linking } = useLinkGithubAccount();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={linking}
      onClick={link}
    >
      <GithubIcon aria-hidden="true" />
      {t("settings:githubIntegration.linkGithub")}
    </Button>
  );
}
