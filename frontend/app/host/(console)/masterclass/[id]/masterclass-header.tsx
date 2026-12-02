import { closeMasterclassAction, deleteMasterclassAction } from "@/app/host/actions";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page";
import { MasterclassStatus } from "@/components/pill";
import { Tabs } from "@/components/tabs";
import { CLOSE_MASTERCLASS, deleteMasterclassConfirmation } from "@/lib/host-confirmations";
import { masterclassActions, masterclassTabs, type MasterclassTab } from "@/lib/masterclass-page";
import type { MasterclassOverview } from "@/lib/masterclasses";
import { LiveCloseMasterclass } from "./live/host-control";
import { OpenMasterclass, OpenMasterclassButton, OpenMasterclassFeedback } from "./open-masterclass-action";
import { ProjectorScreenLink } from "./projector-screen-link";
import styles from "./masterclass-page.module.scss";

/**
 * The header of a Masterclass's tabs (Overview, Live and Results): breadcrumbs, the name with its status, the
 * Course, the tabs and the page actions. Open Masterclass on a Draft, Close Masterclass on an Open one, Delete
 * Masterclass last and set apart on a Draft or Closed one. On Live, Projector screen comes first (disabled on a
 * Draft; while Open, only from `lg`, since the phone's bottom bar holds it below), and Close Masterclass follows
 * the Host control screen: disabled during a Session and while reconnecting (inside its `HostControl`). A
 * refused Open shows under the header. The drill-downs under Results wear a header of their own, so this is
 * not a layout.
 */
export function MasterclassHeader({ masterclass, current }: { masterclass: MasterclassOverview; current: MasterclassTab }) {
  const actions = masterclassActions(masterclass.status);
  const onLive = current === "live";
  const projector = onLive && (
    <span key="projector" className={masterclass.status === "Open" ? styles.wideOnly : undefined}>
      <ProjectorScreenLink masterclass={masterclass} />
    </span>
  );
  const header = (
    <PageHeader
      breadcrumbs={[{ href: "/host", label: "Masterclasses" }]}
      title={masterclass.name}
      status={<MasterclassStatus status={masterclass.status} />}
      description={masterclass.courseTitle}
      tabs={<Tabs label="Masterclass" items={masterclassTabs(masterclass, current)} />}
      actions={[
        projector,
        ...actions.map((action) => {
        switch (action) {
          case "open":
            return <OpenMasterclassButton key={action} />;
          case "close":
            return onLive ? (
              <LiveCloseMasterclass key={action} action={closeMasterclassAction.bind(null, masterclass.id)} />
            ) : (
              <ConfirmAction
                key={action}
                action={closeMasterclassAction.bind(null, masterclass.id)}
                confirmation={CLOSE_MASTERCLASS}
                label="Close Masterclass"
                icon="power"
                pendingLabel="Closing…"
                triggerTestId="close-masterclass"
                feedbackTestIds={{ refused: "close-masterclass-problems" }}
              />
            );
          case "delete":
            return (
              <div key={action} className={styles.apart}>
                <ConfirmAction
                  action={deleteMasterclassAction.bind(null, masterclass.id)}
                  confirmation={deleteMasterclassConfirmation(masterclass.name, masterclass.status === "Closed")}
                  label="Delete Masterclass"
                  icon="trash"
                  pendingLabel="Deleting…"
                  triggerTestId="delete-masterclass"
                  feedbackTestIds={{ refused: "delete-masterclass-problems" }}
                />
              </div>
            );
        }
        }),
      ]}
    />
  );
  if (!actions.includes("open")) return header;
  return (
    <OpenMasterclass masterclassId={masterclass.id}>
      {header}
      <OpenMasterclassFeedback />
    </OpenMasterclass>
  );
}
