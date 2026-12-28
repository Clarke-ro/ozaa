import {
  ClipboardList,
  Clock,
  CreditCard,
  Gift,
  Grid2x2,
  MessageSquare,
  Package,
  Settings,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import type { ActivityCategory } from '@/lib/api/types';

/** One calm Lucide icon per operational log book category. */
export const CATEGORY_ICON: Record<ActivityCategory, LucideIcon> = {
  shift: Clock,
  order: ClipboardList,
  payment: CreditCard,
  table: Grid2x2,
  menu: UtensilsCrossed,
  stock: Package,
  loyalty: Gift,
  guest: MessageSquare,
  settings: Settings,
};
