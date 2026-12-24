import SettingsPage from "../../../[wedding]/settings/page";
import { SettingsOverlay } from "@/components/app/settings/settings-overlay";
import type { WeddingPageProps } from "@/server/projects/wedding-route";

/**
 * Settings over the page it was opened from. The wedding comes from the link,
 * not from the page underneath, so opening another wedding's Settings never
 * shows this one's.
 */
export default function InterceptedSettingsPage(props: WeddingPageProps) {
  return (
    <SettingsOverlay>
      <SettingsPage {...props} />
    </SettingsOverlay>
  );
}
