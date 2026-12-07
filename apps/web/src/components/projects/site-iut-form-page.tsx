"use client";

import { useCallback, useMemo } from "react";
import { ArrowLeftRight } from "lucide-react";

import {
  cloudPoLinesIutFullyAnswered,
  draftsFromCloudPoLines,
  draftsToCloudPoLines,
  parseCloudPoDeliveryDrafts,
  serializeCloudPoDeliveryDrafts,
} from "@/components/projects/cloud-po-delivery-lines";
import {
  orNull,
  ProjectsRecordForm,
  type FormSection,
  type FormValues,
} from "@/components/projects/projects-record-form";
import {
  INTAKE_SUMMARY_EMPTY,
  intakeSummarySection,
  intakeSummaryValues,
  loadIntakeSummaryLookups,
} from "@/components/projects/site-intake-summary";
import {
  advanceSiteInstallation,
  getProject,
  getSiteInstallationByProject,
  updateSiteInstallationByProject,
} from "@/services/projects-portal-service";
import {
  resolveStageOwnerDisplay,
  stageOwnerBannerSection,
} from "@/components/projects/site-stage-assignments";
import {
  isProgressCompleteForAdvance,
  stageClosingSections,
} from "@/components/projects/site-stage-attachment";
import { useSiteStageFormReadOnlyMeta } from "@/components/projects/site-stage-form-read-only-context";
import { SiteStageExportButton } from "@/components/projects/site-stage-export-button";

const EMPTY: FormValues = {
  ...INTAKE_SUMMARY_EMPTY,
  delivery_type: "",
  stage_assignee_label: "",
  cloud_po_lines: "[]",
  iut_progress_status: "",
  iut_attachment_name: "",
  iut_remarks: "",
};

export function SiteIutFormPage({ projectId }: { projectId: string }) {
  const stageFormMeta = useSiteStageFormReadOnlyMeta();

  const load = useCallback(async () => {
    const [project, site, lookups] = await Promise.all([
      getProject(projectId),
      getSiteInstallationByProject(projectId),
      loadIntakeSummaryLookups(),
    ]);
    const owner = resolveStageOwnerDisplay(site, "iut", lookups.employees);

    return {
      values: {
        ...intakeSummaryValues({
          project,
          site,
          branches: lookups.branches,
          customers: lookups.customers,
          employees: lookups.employees,
        }),
        delivery_type: site.delivery_type ?? "",
        stage_assignee_label: owner.stage_assignee_label,
        cloud_po_lines: serializeCloudPoDeliveryDrafts(draftsFromCloudPoLines(site)),
        iut_progress_status: site.iut_progress_status ?? "",
        iut_attachment_name: site.iut_attachment_name ?? "",
        iut_remarks: site.iut_remarks ?? "",
      } satisfies FormValues,
    };
  }, [projectId]);

  const onSave = useCallback(
    async (v: FormValues) => {
      const drafts = parseCloudPoDeliveryDrafts(v.cloud_po_lines);
      const answered = cloudPoLinesIutFullyAnswered(drafts);

      if (isProgressCompleteForAdvance(v.iut_progress_status) && !answered) {
        throw new Error(
          "Answer IUT Yes/No for every PO line before marking Completed. Yes lines need a transfer quantity and new site name. Use Mark all No to skip.",
        );
      }

      await updateSiteInstallationByProject(projectId, {
        cloud_po_lines: draftsToCloudPoLines(drafts),
        iut_progress_status: orNull(v.iut_progress_status),
        iut_attachment_name: orNull(v.iut_attachment_name),
        iut_remarks: orNull(v.iut_remarks),
      });

      if (isProgressCompleteForAdvance(v.iut_progress_status) && answered) {
        await advanceSiteInstallation(projectId, "complete_iut");
      }

      return `/projects/my-jobs`;
    },
    [projectId],
  );

  const sections = useMemo<FormSection[]>(
    () => [
      intakeSummarySection(),
      stageOwnerBannerSection(),
      {
        title: "Inter-Unit Transfer",
        subtitle:
          "For each PO line, choose IUT Yes or No. Yes requires a transfer qty and new site — remaining qty stays on the original site for Onsite Delivery. All No skips transfer.",
        icon: ArrowLeftRight,
        fields: [
          {
            name: "cloud_po_lines",
            label: "PO lines — IUT",
            type: "cloud_po_lines",
            deliveryMode: "iut",
            full: true,
          },
        ],
      },
      ...stageClosingSections(
        "iut_progress_status",
        "iut_attachment_name",
        "iut_remarks",
        "IUT",
      ),
    ],
    [],
  );

  return (
    <ProjectsRecordForm
      title="IUT"
      description="Step 4 - Inter-Unit Transfer per PO line. Next: Onsite Delivery."
      backHref={
        stageFormMeta.readOnly
          ? (stageFormMeta.backHref ?? `/projects/projects/${projectId}`)
          : `/projects/my-jobs`
      }
      backLabel={
        stageFormMeta.readOnly
          ? (stageFormMeta.backLabel ?? "Back")
          : "Back to My Jobs"
      }
      readOnly={stageFormMeta.readOnly}
      readOnlyBanner={stageFormMeta.readOnlyBanner}
      submitLabel="Save"
      sections={sections}
      emptyValues={EMPTY}
      load={load}
      onSave={onSave}
      attachmentProjectId={projectId}
      headerActions={
        stageFormMeta.readOnly ? (
          <SiteStageExportButton projectId={projectId} stage="iut" />
        ) : null
      }
    />
  );
}
