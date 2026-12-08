import { usePublicConfig } from "../utils/usePublicConfig";
import { PrizesSection } from "./PrizesSection";

export function OrderPrizesSection() {
  const orderId = new URLSearchParams(window.location.search).get("external_reference");
  const config = usePublicConfig(orderId ? `/orders/${encodeURIComponent(orderId)}/prizes` : "/config");
  if (!config?.prizes_config) return null;

  return (
    <div class="mb-14">
      <PrizesSection config={config.prizes_config} variant="plain" />
    </div>
  );
}
