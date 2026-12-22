import type { Metadata } from "next";
import { AuthFrame } from "@/components/account/AuthScreens";
import { GetApp } from "@/components/account/GetApp";

export const metadata: Metadata = { title: "Get the app · Krasis One" };

/** Public page to share with clients: krasis-one-agent.vercel.app/download */
export default function DownloadPage() {
  return (
    <AuthFrame footer={<span>Works on Mac, Windows, iPhone, iPad and Android. Sign in with the account Krasis gave you.</span>}>
      <GetApp />
    </AuthFrame>
  );
}
