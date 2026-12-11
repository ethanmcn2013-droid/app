import SettingsPage from "../../settings/page";
import { SettingsOverlay } from "@/components/app/settings/settings-overlay";

export default function InterceptedSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ workspaceId?: string | string[] }>;
}) {
  // The Project switch lands on Settings with the Project it made active; the
  // overlay passes that on so the switch can verify itself here too.
  return (
    <SettingsOverlay>
      <SettingsPage searchParams={searchParams} />
    </SettingsOverlay>
  );
}
