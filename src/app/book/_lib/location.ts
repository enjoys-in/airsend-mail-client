import { Link2, MapPin, Phone, Video, type LucideIcon } from "lucide-react";
import type { BookingLocationType } from "@/lib/api/booking";

export const LOCATION_ICON: Record<BookingLocationType, LucideIcon> = {
  airsend_meet: Video,
  phone: Phone,
  in_person: MapPin,
  custom: Link2,
};

const FALLBACK_LABEL: Record<BookingLocationType, string> = {
  airsend_meet: "AirSend Meet",
  phone: "Phone call",
  in_person: "In person",
  custom: "Details after booking",
};

export function locationText(type: BookingLocationType, label?: string): string {
  return label?.trim() || FALLBACK_LABEL[type] || "";
}
