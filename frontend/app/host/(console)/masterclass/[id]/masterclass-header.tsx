import { closeMasterclassAction, deleteMasterclassAction } from "@/app/host/actions";
import { ConfirmAction } from "@/components/confirm-action";
import { PageHeader } from "@/components/page";
import { MasterclassStatus } from "@/components/pill";
import { Tabs } from "@/components/tabs";
import { CLOSE_MASTERCLASS, deleteMasterclassConfirmation } from "@/lib/host-confirmations";
import { masterclassActions, masterclassTabs, type MasterclassTab } from "@/lib/masterclass-page";
import type { MasterclassOverview } from "@/lib/masterclasses";
import { OpenMasterclass, OpenMasterclassButton, OpenMasterclassFeedback } from "./open-masterclass-action";
import styles from "./masterclass-page.module.scss";

/**
 * The header of a Masterclass's tabs (Overview and Results; Live is today's live screen until it moves in):
 * breadcrumbs, the name with its status, the Course, the tabs and the page actions. Open Masterclass on a
 * Draft, Close Masterclass on an Open one, Delete Masterclass last and set apart on a Draft or Closed one.
 * A refused Open shows under the header. The drill-downs under Results wear a header of their own, so this
 * is not a layout.
 */
export function MasterclassHeader({ masterclass, current }: { masterclass: MasterclassOverview; current: MasterclassTab }) {
  const actions = masterclassActions(masterclass.status);
  const header = (
    <PageHeader
      breadcrumbs={[{ href: "/host", label: "Masterclasses" }]}
      title={masterclass.name}
      status={<MasterclassStatus status={masterclass.status} />}
      description={masterclass.courseTitle}
      tabs={<Tabs label="Masterclass" items={masterclassTabs(masterclass, current)} />}
      actions={actions.map((action) => {
        switch (action) {
          case "open":
            return <OpenMasterclassButton key={action} />;
          case "close":
            return (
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
      })}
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
