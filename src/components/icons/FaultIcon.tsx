import { Icon, type IconProps } from './Icon';

export function FaultIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v5" /><path d="M12 17.5h.01" />
    </Icon>
  );
}
