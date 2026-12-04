import { OperatorBalance } from "./OperatorBalance";

/** Staff pages wait for the sign-in check in the browser, so they are not expected to render instantly. */
export const instant = false;

export default function Page() {
  return <OperatorBalance />;
}
