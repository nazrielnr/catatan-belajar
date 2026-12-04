// Ikon: HugeIcons (gratis, gaya stroke) lewat @hugeicons/react.
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Note01Icon, Search01Icon, SparklesIcon, Settings01Icon, Folder01Icon, Delete02Icon, PencilEdit02Icon, Add01Icon,
  ArrowLeft01Icon, ChartColumnIcon, TextBoldIcon, TextItalicIcon, TextStrikethroughIcon, Heading01Icon, Heading02Icon, Heading03Icon,
  LeftToRightListBulletIcon, LeftToRightListNumberIcon, CheckListIcon, QuoteDownIcon, SourceCodeIcon, CodeIcon, Link01Icon, ImageAdd01Icon, MinusSignIcon,
  MessageAdd01Icon, MoreHorizontalIcon, Sorting01Icon, Cancel01Icon, Copy01Icon, ParagraphIcon, AiMagicIcon, Logout01Icon, Download01Icon, SentIcon, WifiOffIcon, Tick02Icon, SecurityCheckIcon,
} from '@hugeicons/core-free-icons';

type P = { size?: number; strong?: boolean };
const mk = (icon: any, size = 22) => ({ size: s = size, strong }: P) => <HugeiconsIcon icon={icon} size={s} strokeWidth={strong ? 2 : 1.6} aria-hidden="true" />;
export const Compose = mk(PencilEdit02Icon);
export const Folder = mk(Folder01Icon);
export const Notes = mk(Note01Icon);
export const Sparkle = mk(AiMagicIcon);
export const Trash = mk(Delete02Icon);
export const Search = mk(Search01Icon, 17);
export const Back = mk(ArrowLeft01Icon, 24);
export const Chart = mk(ChartColumnIcon);
export const Out = mk(Logout01Icon);
export const Download = mk(Download01Icon);
export const Send = mk(SentIcon, 20);
export const Wifi = mk(WifiOffIcon, 16);
export const Check = mk(Tick02Icon, 16);
export const Gear = mk(Settings01Icon);
export const Plus = mk(Add01Icon, 28);
export const Shield = mk(SecurityCheckIcon);

export const Bold = mk(TextBoldIcon, 18);
export const Italic = mk(TextItalicIcon, 18);
export const Strike = mk(TextStrikethroughIcon, 18);
export const H1 = mk(Heading01Icon, 18);
export const H2 = mk(Heading02Icon, 18);
export const H3 = mk(Heading03Icon, 18);
export const Bullets = mk(LeftToRightListBulletIcon, 18);
export const Numbers = mk(LeftToRightListNumberIcon, 18);
export const Todo = mk(CheckListIcon, 18);
export const Quote = mk(QuoteDownIcon, 18);
export const CodeBlock = mk(SourceCodeIcon, 18);
export const InlineCode = mk(CodeIcon, 18);
export const LinkIcon = mk(Link01Icon, 18);
export const ImageIcon = mk(ImageAdd01Icon, 18);
export const Divider = mk(MinusSignIcon, 18);
export const More = mk(MoreHorizontalIcon, 22);
export const SortIcon = mk(Sorting01Icon, 20);
export const NewChat = mk(MessageAdd01Icon, 22);
export const Close = mk(Cancel01Icon, 18);
export const CopyIcon = mk(Copy01Icon, 18);
export const Text = mk(ParagraphIcon, 18);
