import { BookOpen, Dumbbell, Droplets, Heart, Leaf, Moon, PenLine, Sun, type LucideIcon } from 'lucide-react-native';
import { HABIT_COLORS, HabitIconId } from '../constants/habits';

export { HABIT_COLORS };

export const HABIT_ICON_OPTIONS: Array<{ id: HabitIconId; Icon: LucideIcon }> = [
  { id: 'sun', Icon: Sun },
  { id: 'droplets', Icon: Droplets },
  { id: 'book', Icon: BookOpen },
  { id: 'dumbbell', Icon: Dumbbell },
  { id: 'moon', Icon: Moon },
  { id: 'heart', Icon: Heart },
  { id: 'leaf', Icon: Leaf },
  { id: 'pen', Icon: PenLine },
];
