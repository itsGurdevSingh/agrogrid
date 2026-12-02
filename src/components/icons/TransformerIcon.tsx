import { Icon, type IconProps } from './Icon';

export function TransformerIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="9" cy="12" r="5" /><circle cx="15" cy="12" r="5" /><path d="M2 12h2" /><path d="M20 12h2" />
    </Icon>
  );
}
