/** The icons editors can pick in the CMS (see ICONS in @ysb/shared). An explicit map keeps bundles small. */
import {
  AlertTriangle, Award, BadgeCheck, BookOpen, Briefcase, Building2, CalendarDays, CheckCircle2, Clock, Compass, Eye, FileCheck2, FileSearch, Flag, Gavel, Globe,
  GraduationCap, Handshake, Heart, HeartHandshake, Info, Landmark, Layers, Leaf, Lightbulb, LineChart, Mail, MapPin, Megaphone, Mic, Network, Newspaper, Phone,
  Rocket, Scale, School, ShieldCheck, Sparkles, Sprout, Star, Store, Target, Trophy, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { IconName } from "@ysb/shared";

export const CMS_ICONS: Record<IconName, LucideIcon> = {
  Users, School, HeartHandshake, Trophy, CalendarDays, BookOpen, BadgeCheck, MapPin, Store, Sprout, Award, GraduationCap, Rocket, Target, Eye, Scale, FileSearch,
  FileCheck2, Gavel, ShieldCheck, Handshake, Landmark, Network, Mail, Phone, Clock, Globe, Lightbulb, Briefcase, Building2, Megaphone, Star, Sparkles, Info,
  AlertTriangle, CheckCircle2, Newspaper, Mic, Leaf, Heart, Flag, Compass, Layers, LineChart, Wallet,
};

export function CmsIcon({ name, className }: { name: string; className?: string }) {
  const I = CMS_ICONS[name as IconName];
  return I ? <I className={className} aria-hidden /> : null;
}
