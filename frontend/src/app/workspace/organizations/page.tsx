import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2Icon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  OrgDirectorySidebar,
  type OrgHubView,
  type OrgSection,
} from "@/components/organizations/org-directory-sidebar";
import {
  OrgAgentsDirectoryPanel,
  OrgCreateJoinPanel,
  OrgInvitesPanel,
  OrgTeamsDirectoryPanel,
} from "@/components/organizations/org-hub-panels";
import { OrganizationDetail } from "@/components/organizations/organization-detail";
import {
  orgError,
  useOrgAction,
} from "@/components/organizations/use-org-action";
import {
  WorkspaceBody,
  WorkspaceContainer,
} from "@/components/workspace/workspace-container";
import { useI18n } from "@/core/i18n/hooks";
import {
  createOrganization,
  listOrganizations,
} from "@/core/organizations/api";
import { ORG_COPY, type OrgCopy } from "@/core/organizations/copy";
import { organizationActor } from "@/core/organizations/permissions";
import { useAuth } from "@/providers/AuthProvider";

function OrganizationWorkspace({
  actor,
  copy,
}: {
  actor: string;
  copy: OrgCopy;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["organizations", actor],
    queryFn: ({ signal }) => listOrganizations(signal),
    retry: false,
  });
  const action = useOrgAction(copy, () => query.refetch());
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [view, setView] = useState<OrgHubView>("org");
  const [section, setSection] = useState<OrgSection>("all");

  const organizations = query.data ?? [];
  const organization =
    organizations.find((entry) => entry.id === selected) ?? organizations[0];

  return (
    <WorkspaceContainer mobileNavigation className="px-0 pb-0 md:px-0">
      <WorkspaceBody className="items-stretch pt-0">
        <div className="flex min-h-0 w-full flex-1 flex-col md:flex-row">
          <OrgDirectorySidebar
            organizations={organizations}
            selectedOrgId={organization?.id ?? ""}
            activeView={view}
            orgSection={section}
            copy={copy}
            refreshing={query.isFetching || action.busy}
            onRefresh={() => void query.refetch()}
            onSelectView={(nextView) => setView(nextView)}
            onSelectOrg={(orgId, nextSection = "all") => {
              setSelected(orgId);
              setView("org");
              setSection(nextSection);
            }}
          />

          <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="mx-auto w-full max-w-5xl space-y-5 pb-8">
              {view === "invites" && (
                <OrgInvitesPanel actor={actor} copy={copy} />
              )}

              {view === "create-join" && (
                <OrgCreateJoinPanel
                  actor={actor}
                  copy={copy}
                  onOrgCreated={(created) => {
                    setSelected(created.id);
                    setView("org");
                    setSection("all");
                    void query.refetch();
                  }}
                />
              )}

              {view === "agents" && (
                <OrgAgentsDirectoryPanel
                  copy={copy}
                  activeOrg={organization}
                  canManageActiveOrg={Boolean(actor && organization)}
                  onAddedToOrg={() =>
                    queryClient.invalidateQueries({
                      queryKey: ["organization-details"],
                    })
                  }
                />
              )}

              {view === "teams" && (
                <OrgTeamsDirectoryPanel actor={actor} copy={copy} />
              )}

              {view === "org" && (
                <>
                  <header>
                    <h1 className="text-2xl font-semibold">{copy.title}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {copy.intro}
                    </p>
                  </header>

                  {!!actor ? (
                    <form
                      className="workspace-panel flex flex-wrap items-end gap-3 rounded-xl px-5 py-4"
                      onSubmit={(event) => {
                        event.preventDefault();
                        if (!name.trim() || action.busy) return;
                        void action.run(async () => {
                          const created = await createOrganization(
                            name.trim(),
                            actor,
                          );
                          setSelected(created.id);
                          setSection("all");
                          setName("");
                        });
                      }}
                    >
                      <label className="min-w-0 max-w-sm flex-1 space-y-1.5 text-sm">
                        <span className="block font-medium">{copy.name}</span>
                        <Input
                          required
                          maxLength={256}
                          value={name}
                          onChange={(event) => setName(event.target.value)}
                        />
                      </label>
                      <Button disabled={!name.trim() || action.busy}>
                        {copy.create}
                      </Button>
                    </form>
                  ) : (
                    <p className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                      {copy.signedIn}
                    </p>
                  )}

                  {action.error && (
                    <p role="alert" className="text-destructive">
                      {action.error}
                    </p>
                  )}

                  {query.isPending && <p role="status">{copy.loading}</p>}

                  {query.error && (
                    <div role="alert" className="space-y-2">
                      <p>{orgError(query.error, copy)}</p>
                      <Button
                        variant="outline"
                        onClick={() => void query.refetch()}
                      >
                        {copy.retry}
                      </Button>
                    </div>
                  )}

                  {query.data && !query.error && !organizations.length && (
                    <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-muted/15 px-6 text-center">
                      <div className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
                        <Building2Icon className="size-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{copy.empty}</p>
                        {!!actor && (
                          <p className="mt-1 max-w-sm text-xs leading-5 text-muted-foreground">
                            {copy.emptyHint}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {query.data &&
                    !query.error &&
                    !!organizations.length &&
                    organization && (
                      <OrganizationDetail
                        key={`${actor}:${organization.id}`}
                        organization={organization}
                        actor={actor}
                        copy={copy}
                        section={section}
                        onSectionChange={setSection}
                        reloadOrganizations={() => query.refetch()}
                      />
                    )}
                </>
              )}
            </div>
          </main>
        </div>
      </WorkspaceBody>
    </WorkspaceContainer>
  );
}

export default function OrganizationsPage() {
  const { user, isAuthenticated, authStatus, isLoading } = useAuth();
  const { locale } = useI18n();
  const copy = ORG_COPY[locale];
  const actor = organizationActor(
    user,
    isAuthenticated && authStatus?.enabled === true,
  );
  if (isLoading) return <p role="status">{copy.loading}</p>;
  // Remount every account scope: discard drafts, confirmations and late mutation results.
  return (
    <OrganizationWorkspace
      key={`${user?.actor_id || user?.user_id || "local"}:${actor}`}
      actor={actor}
      copy={copy}
    />
  );
}
