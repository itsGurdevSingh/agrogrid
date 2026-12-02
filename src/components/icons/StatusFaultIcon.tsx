import { Icon, type IconProps } from './Icon';

export function StatusFaultIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.5 3h7L21 8.500v7L15.5 21h-7L3 15.500v-7z" /><path d="m9 9 6 6" /><path d="m15 9-6 6" />
    </Icon>
  );
}
