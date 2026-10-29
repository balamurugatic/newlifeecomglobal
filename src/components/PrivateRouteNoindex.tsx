import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";

// Private / transactional areas that must never appear in search results.
const PRIVATE_PREFIXES = [
  "/admin", "/dashboard", "/service", "/crm", "/cart", "/checkout", "/order-success",
  "/track", "/forgot-password", "/reset-password", "/welcome", "/certificate", "/install",
];

export const isPrivatePath = (p: string) =>
  PRIVATE_PREFIXES.some((pre) => p === pre || p.startsWith(pre + "/") || p.startsWith(pre + "-"));

const PrivateRouteNoindex = () => {
  const { pathname } = useLocation();
  if (!isPrivatePath(pathname)) return null;
  return (
    <Helmet>
      <meta name="robots" content="noindex, nofollow" />
    </Helmet>
  );
};

export default PrivateRouteNoindex;
