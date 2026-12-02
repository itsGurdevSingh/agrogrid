import { Icon, type IconProps } from './Icon';

export function ListIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 6h13" /><path d="M8 12h13" /><path d="M8 18h13" /><path d="M3.5 6h.01" /><path d="M3.5 12h.01" /><path d="M3.5 18h.01" />
    </Icon>
  );
}
