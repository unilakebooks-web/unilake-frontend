"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingCart,
  BookOpen,
  BookMarked,
  Users,
  Megaphone,
  Star,
  UsersRound,
  MessageSquare,
  Mail,
  Image as ImageIcon,
  LogOut,
  Globe,
  Palette,
  Play,
  HelpCircle,
  FileText,
  ScrollText,
  Settings,
  MessageSquareQuote,
  Contact,
  Ticket,
  FlaskConical,
  Send,
  ShieldCheck,
  Search,
  History,
  UserX,
  Loader2,
  Eye,
  IndianRupee,
  Receipt,
} from "lucide-react";
import { useAuth } from "@/app/hooks/useAuth";
import { UserRole } from "@/app/types/auth";
import { useUnreadCounts } from "@/hooks/useUnread";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";

const NAV_ITEMS = [
  { label: "Overview", icon: LayoutDashboard, href: "/admin/overview" },
  { label: "Revenue", icon: IndianRupee, href: "/admin/revenue" },
  { label: "Bills and Receipts", icon: Receipt, href: "/admin/billing-documents" },
  { label: "Orders", icon: ShoppingCart, href: "/admin/orders" },
  { label: "Customers", icon: Contact, href: "/admin/customers" },
  { label: "Comics", icon: BookOpen, href: "/admin/comics" },
  { label: "Countries", icon: Globe, href: "/admin/countries" },
  { label: "Coupons", icon: Ticket, href: "/admin/coupons" },
  { label: "Paid Preview", icon: Eye, href: "/admin/paid-preview" },
  { label: "Emails", icon: Send, href: "/admin/emails" },
  { label: "Data deletion", icon: ShieldCheck, href: "/admin/data-deletion" },
  { label: "Data requests", icon: UserX, href: "/admin/data-requests" },
  { label: "Sample Books", icon: FlaskConical, href: "/admin/samples" },
  { label: "Themes", icon: Palette, href: "/admin/themes" },
  { label: "Users", icon: Users, href: "/admin/users" },
  { label: "Announcement Bar", icon: Megaphone, href: "/admin/announcement-bar" },
  { label: "Customer Reviews", icon: Star, href: "/admin/customer-reviews" },
  { label: "Google Reviews", icon: MessageSquareQuote, href: "/admin/google-reviews" },
  { label: "Book Reviews", icon: BookMarked, href: "/admin/book-reviews" },
  { label: "Team Members", icon: UsersRound, href: "/admin/team-members" },
  { label: "Feedback", icon: MessageSquare, href: "/admin/feedback" },
  { label: "Contact Enquiries", icon: Mail, href: "/admin/contact-enquiries" },
  { label: "Hero Slides", icon: ImageIcon, href: "/admin/hero-slides" },
  { label: "How It Works", icon: Play, href: "/admin/how-it-works" },
  { label: "FAQ", icon: HelpCircle, href: "/admin/faqs" },
  { label: "Blog", icon: FileText, href: "/admin/blogs" },
  { label: "Pages", icon: ScrollText, href: "/admin/pages" },
  { label: "SEO", icon: Search, href: "/admin/seo" },
  { label: "Settings", icon: Settings, href: "/admin/settings" },
  { label: "Activity Log", icon: History, href: "/admin/activity-log" },
];

// What a sub-admin sees: an allowlist of entries, so an entry added to NAV_ITEMS later stays hidden from
// them until it is listed here on purpose. ⚠️ Follows the backend list of routes a sub-admin may use
// (Unilake-backend src/config/subAdminRoutes.ts, the order routes): change both together.
const SUB_ADMIN_NAV_HREFS = ["/admin/orders"];

export function AdminSidebar() {
  const pathname = usePathname();
  const { logout, user } = useAuth();
  const navItems =
    user?.role === UserRole.SUB_ADMIN
      ? NAV_ITEMS.filter((item) => SUB_ADMIN_NAV_HREFS.includes(item.href))
      : NAV_ITEMS;

  const unread = useUnreadCounts(pathname);
  const unreadByHref: Record<string, number> = {
    "/admin/orders": unread?.orders ?? 0,
    "/admin/contact-enquiries": unread?.contactEnquiries ?? 0,
  };

  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout("/");
    } catch (e) {
      console.error(e);
      setLoggingOut(false);
    }
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-[#914A8C]/20 bg-[#F8E7D2] !top-[86px] !h-[calc(100vh-86px)]">
      <SidebarHeader className="p-4 group-data-[collapsible=icon]:!p-2 border-b border-[#914A8C]/20 flex flex-row items-center gap-2 overflow-hidden">
        <div className="shrink-0 flex items-center justify-center w-8 h-8 rounded-md bg-[#914A8C] text-[#FFD54A]">
          <span className="font-bold">UL</span>
        </div>
        <div className="flex-1 truncate font-bold text-[#914A8C] tracking-wide uppercase">
          Admin Console
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = pathname === item.href;
                const unreadCount = unreadByHref[item.href] ?? 0;
                return (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={isActive}
                      tooltip={item.label}
                      className={`
                        transition-colors hover:bg-[#914A8C]/10 hover:text-[#914A8C]
                        ${isActive ? "bg-[#914A8C] text-white hover:bg-[#914A8C] hover:text-white" : "text-[#914A8C]/70"}
                      `}
                    >
                      <item.icon className="shrink-0" />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {unreadCount > 0 && (
                      <SidebarMenuBadge
                        className="bg-[#FFD54A] font-bold !text-[#914A8C]"
                      >
                        {unreadCount > 99 ? "99+" : unreadCount}
                        <span className="sr-only"> new</span>
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-[#914A8C]/20">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={handleLogout}
              disabled={loggingOut}
              tooltip="Log Out"
              className="text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
            >
              {loggingOut ? <Loader2 className="shrink-0 animate-spin" /> : <LogOut className="shrink-0" />}
              <span>Log Out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
