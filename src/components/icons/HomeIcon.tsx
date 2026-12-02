import { Icon, type IconProps } from './Icon';

export function HomeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 11 12 3l9 8" /><path d="M5 9.500V21h5v-6h4v6h5V9.5" />
    </Icon>
  );
}
