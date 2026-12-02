import { Icon, type IconProps } from './Icon';

export function StarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.100L12 16.9 6.6 19.900l1-6.100L3.2 9.500l6.1-.9z" />
    </Icon>
  );
}
