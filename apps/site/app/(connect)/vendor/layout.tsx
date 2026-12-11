import VendorLayoutClient from "./VendorLayoutClient";

export const metadata = { title: { absolute: "Maker Dashboard | Moveee" } };

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  return <VendorLayoutClient>{children}</VendorLayoutClient>;
}
