import type { Metadata } from "next";
import Link from "next/link";
import TriviaGame from "@/components/games/TriviaGame";
import "@/app/games.css";

export const metadata: Metadata = {
  title: { absolute: "Culture Trivia | Culture Games | Moveee" },
  description:
    "10 daily trivia questions spanning music, film, literature, history, and visual art.",
};

export default function TriviaPage() {
  return (
    <div className="game-page">
      <TriviaGame />
    </div>
  );
}
