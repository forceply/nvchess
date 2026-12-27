export const metadata = {
  title: "Game",
  description:
    "Follow live chess events accessible for blind and visually impaired",
};

export default function GameLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-2xl lg:w-xs   container  mx-auto ">{children}</div>
  );
}
