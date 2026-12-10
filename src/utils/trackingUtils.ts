/**
 * Helper to resolve the container / forwarder tracking URL from a shipment object.
 * Substitutes {container} with container number if present.
 */
export function resolveTrackingUrl(shipment: any): string | null {
  if (!shipment) return null;

  const rawUrl =
    shipment.forwarder_url ||
    shipment.s_forwarder_url ||
    shipment.tracking_url ||
    shipment.s_mother_vessel_id?.tracking_url ||
    shipment.forwarder?.tracking_url ||
    shipment.d_forwarder_url ||
    shipment.gi_forwarder_url ||
    (typeof shipment.s_mother_vessel_id === 'object' ? shipment.s_mother_vessel_id?.tracking_url : null) ||
    (typeof shipment.forwarder === 'object' ? shipment.forwarder?.tracking_url : null) ||
    null;

  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) return null;

  let url = rawUrl.trim();
  const containerNo =
    shipment.s_container_no ||
    shipment.containerNo ||
    shipment.container_no ||
    shipment.d_container_no ||
    shipment.d_vechile_no ||
    shipment.vehicleNo ||
    shipment.gi_container_no ||
    '';

  if (url.includes('{container}')) {
    url = url.replace(/\{container\}/gi, encodeURIComponent(containerNo));
  }

  return url.startsWith('http://') || url.startsWith('https://') ? url : `https://${url}`;
}
