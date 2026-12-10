import type { Metadata } from "next";
import LoginView from "@/components/LoginView";

export const metadata: Metadata = {
  title: "Entrar · Anco",
  description:
    "Acesse sua conta com segurança para salvar seus flashcards, níveis e progresso XP na nuvem.",
};

export default function LoginPage() {
  return <LoginView />;
}
