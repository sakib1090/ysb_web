// Drop-in replacement for "next/link" in the single-file build.
import { forwardRef, type AnchorHTMLAttributes, type MouseEvent } from "react";
import { navigate } from "./router-core";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string; prefetch?: boolean; replace?: boolean; scroll?: boolean };

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, onClick, replace, prefetch: _p, scroll: _s, target, ...rest }, ref) {
  const external = /^(https?:|mailto:|tel:)/.test(href);
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || external || target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href, { replace });
  };
  return <a ref={ref} href={external ? href : "#" + href} target={target} onClick={handle} {...rest} />;
});
export default Link;
