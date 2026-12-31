// Explicit historical groups; only exact validated private composition adds sibling SQL.
import {diskInventory,selectIntegrationMigrationOrder} from './nmi-integration-inventory.mjs';
export const baselineOrder=[
  "20260923114743_create_course_progress_schema.sql",
  "20260923114822_harden_course_security_and_indexes.sql",
  "20260923115114_revoke_public_rls_helper_execution.sql",
  "20260923115706_grant_authenticated_course_api_access.sql",
  "20260923115732_restrict_authenticated_course_privileges.sql",
  "20260923121707_add_st_lucia_registration_and_account_linking.sql",
  "20260923122017_secure_st_lucia_registration_claim_after_login.sql",
  "20260925200310_organization_foundation.sql",
  "20260925200318_harden_outreach_claim.sql",
  "20260925202633_lesson_notes.sql",
  "20260926000821_followup_tasks.sql",
  "20260926022613_staff_access_and_people.sql",
  "20260926024742_household_records.sql",
  "20260926032026_department_tags.sql",
  "20260926034222_tag_workflows.sql",
  "20260926035410_giving_configuration.sql",
  "20260926040812_participant_portals.sql",
  "20260928172557_people_staff_v1.sql",
  "20261004055336_outreach_partner_intake_v1.sql",
  "20261004154340_allow_bessemer_outreach_registrations.sql",
  "20261004230453_outreach_partner_gateway.sql",
  "20261005161946_outreach_network_limit_120.sql"
];
export const candidateOrder=[
  "20261016201932_huntsville_registration_foundation.sql",
  "20261016201933_huntsville_registration_draft.sql"
];
export const campaignMigrationOrder=[
  '20261219120000_allow_minden_decision_registrations.sql',
  '20261219130000_minden_decisions_in_registration_view.sql',
  '20261219152000_fix_minden_claim_course_id_type.sql',
  '20261220174416_st_thomas_mission_signup.sql',
  '20261220175613_st_thomas_volunteer_applications.sql'
];
export const currentMainOrder=[
  '20261022201357_operations_admin_security.sql',
  '20261117190320_outreach_volunteer_applications_v1.sql',
  '20261117191223_outreach_volunteer_review_list_fix.sql',
  ...campaignMigrationOrder
];
export const productionOrder=[...baselineOrder,...candidateOrder,"20261018121900_allow_huntsville_decision_registrations.sql"];
export const forwardOrder=[productionOrder.at(-1),currentMainOrder[0]];
export const migrationOrder=[...baselineOrder,...candidateOrder,...forwardOrder];
export const givingOrder=[
  "20261019002847_nmi_friday_giving_core_giv_1.sql",
  "20261019002848_nmi_friday_giving_finance_management_giv_2a.sql",
  "20261019002849_nmi_friday_giving_reports_statements_giv_2b.sql",
  "20261019002850_nmi_friday_platform_forms_giv_2c.sql",
  "20261019002851_nmi_friday_forms_conflict_http_409.sql",
  "20261019002853_nmi_friday_giving_provider_foundation_giv_3a.sql",
  "20261019002854_nmi_friday_giving_nmi_sandbox_giv_3b.sql",
  "20261019002855_nmi_friday_giving_payment_operations_giv_3d.sql",
  "20261019002856_nmi_friday_giving_payment_ops_amount_filters.sql"
];
export const integrationOrder=["20261019003215_nmi_friday_operations_bridge.sql"];
export const executionOrder=["20261019010048_nmi_sandbox_execution.sql","20261019010932_nmi_sandbox_recovery_reconciliation.sql"];
// Primary-owned dependency, appended after all twelve Giving forward files.
export const gate0Order=["20261019012735_shared_platform_gate0.sql"];
export const checkoutOrder=["20261129135013_nmi_giving_designation_legs.sql"];
export const peopleRound1Order=[
  '20261203000100_global_propel_people_serving_foundation.sql',
  '20261203000200_global_propel_family_hub.sql',
  '20261203000300_member_household_intake.sql',
  '20261203000400_dream_team_person_applications.sql'
];
export const tenantMigrationOrder=[
  '20261203160000_tenant_provisioning.sql',
  '20261203160100_tenant_legacy_isolation.sql'
];
export const partnerPlatformMigrationOrder=[
  '20261203160200_partner_platform.sql',
  '20261203160300_partner_courses.sql'
];
export const guestFlowMigrationOrder=[
  '20261204000100_guest_team_access.sql',
  '20261204080100_guest_flow_delivery.sql',
  '20261204080200_guest_flow.sql',
  '20261204080300_guest_dream_track.sql'
];
export const guestIntakeMigrationOrder=[
  '20261204130000_guest_intake.sql',
  '20261213183406_guest_card_delivery.sql'
];
export const classroomCheckinMigrationOrder=[
  '20261206000100_classroom_checkin.sql',
  '20261206000200_classroom_family.sql',
  '20261206000300_classroom_import.sql',
  '20261206000400_classroom_contact.sql',
  '20261206000500_classroom_events.sql',
  '20261207133000_classroom_allergy_alert.sql',
  '20261207180000_classroom_family_checkout.sql',
  '20261207180100_classroom_tag_policy.sql',
  '20261207180200_classroom_email_search.sql',
  '20261209110000_classroom_attendance_summary.sql',
  '20261209114500_classroom_capacity_and_comparison.sql',
  '20261209130000_classroom_teacher_resources.sql',
  '20261209140000_classroom_walkthrough_adjustments.sql',
  '20261209140100_classroom_pickup_review.sql',
  '20261209140200_classroom_profile_scope.sql',
  '20261209140300_classroom_preprint_review.sql',
  '20261210110000_classroom_immediate_label_review.sql',
  '20261210110100_classroom_read_queued_review.sql',
  '20261210121000_classroom_puppet_skits.sql',
  '20261228171848_classroom_pickup_receipt.sql',
  '20261228192337_classroom_family_details.sql',
  '20261228192356_classroom_labels_and_report.sql',
  '20261228192459_classroom_roster_and_volunteers.sql',
  '20261228192502_classroom_station_summary.sql',
  '20261228211010_classroom_room_history.sql',
  '20261228211020_classroom_family_history.sql',
  '20261229020000_classroom_arrival_alerts.sql',
  '20261229131700_classroom_parent_lessons.sql'
];
export const serveTeamsMigrationOrder=[
  '20261206100000_global_propel_serve_teams.sql',
  '20261206100100_global_propel_serve_delivery.sql',
  '20261206102000_global_propel_serve_people.sql',
  '20261215170157_reconcile_classroom_and_serve_family_hub.sql'
];
export const nmiOrder=[...productionOrder,...givingOrder,...integrationOrder,...executionOrder,...gate0Order,...checkoutOrder];
// NMI fixtures use the exact current-main and candidate inventories.
export const nmiMigrationOrder=selectIntegrationMigrationOrder({
  ...diskInventory(new URL('../../',import.meta.url)),
  nmiOrder,currentMainOrder,peopleRound1Order,tenantMigrationOrder,partnerPlatformMigrationOrder,guestFlowMigrationOrder,guestIntakeMigrationOrder,
  classroomCheckinMigrationOrder,serveTeamsMigrationOrder
});
