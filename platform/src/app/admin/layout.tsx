/** Every admin page sits in one area, so the admin's own look (lib: admin.css "admin-area") applies to all of them. */
export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="admin-area">{children}</div>;
}
