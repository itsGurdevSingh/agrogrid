import { Icon, type IconProps } from './Icon';

export function StatusCompensationIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" /><path d="M12.5 6.5 9 12.500h6L11.5 17.5" />
    </Icon>
  );
}
