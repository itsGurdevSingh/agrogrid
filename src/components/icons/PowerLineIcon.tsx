import { Icon, type IconProps } from './Icon';

export function PowerLineIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2v20" /><path d="M6 6h12" /><path d="M8 11h8" /><path d="M9 22l3-11 3 11" /><path d="M2 8c3 2 6 2 10 0s7-2 10 0" />
    </Icon>
  );
}
