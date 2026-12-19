import { Activity, BookOpen, Crosshair, Droplets, Dumbbell, Moon, PenLine, Zap, type LucideIcon } from 'lucide-react-native';
import { HABIT_COLORS, HabitIconId } from '../constants/habits';

export { HABIT_COLORS };

export const HABIT_ICON_OPTIONS: Array<{ id: HabitIconId; Icon: LucideIcon }> = [
  { id: 'sun', Icon: Crosshair },
  { id: 'droplets', Icon: Droplets },
  { id: 'book', Icon: BookOpen },
  { id: 'dumbbell', Icon: Dumbbell },
  { id: 'moon', Icon: Moon },
  { id: 'heart', Icon: Activity },
  { id: 'leaf', Icon: Zap },
  { id: 'pen', Icon: PenLine },
];
