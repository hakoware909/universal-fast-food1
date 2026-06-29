"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { name: "Users", href: "/dashboard/users" },
  { name: "Orders", href: "/dashboard/orders" },
  { name: "Products", href: "/dashboard/products" },
  { name: "Merchants", href: "/dashboard/merchants" },
];

export default function DashboardPage() {
  const pathname = usePathname();
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#fff5f5" }}>
      <aside style={{ width: 220, background: "#fff", borderRight: "2px solid #ef4444", padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
        <img src="/uff-logo.png" alt="UFF Logo" style={{ width: 48, marginBottom: 24, marginLeft: 'auto', marginRight: 'auto' }} />
        <h2 style={{ color: "#b91c1c", fontWeight: 700, fontSize: 20, textAlign: 'center', marginBottom: 24 }}>UFF Admin</h2>
        {navItems.map((item) => (
          <Link key={item.href} href={item.href} style={{
              color: pathname === item.href ? "#fff" : "#b91c1c",
              background: pathname === item.href ? "#ef4444" : "transparent",
              padding: "10px 16px",
              borderRadius: 6,
              fontWeight: 600,
              textDecoration: "none",
              transition: "background 0.2s, color 0.2s",
              display: 'block',
          }}>
            {item.name}
          </Link>
        ))}
      </aside>
      <main style={{ flex: 1, padding: 40 }}>
        <h1 style={{ color: "#b91c1c", fontSize: 28, fontWeight: 700 }}>Welcome to the UFF Admin Dashboard</h1>
        <p style={{ marginTop: 16, color: "#333", fontSize: 18 }}>Select a section from the sidebar to manage users, orders, products, and merchants.</p>
      </main>
    </div>
  );
} 