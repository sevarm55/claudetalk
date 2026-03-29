export const metadata = {
  title: "ClaudeTalk Widget",
};

export default function WidgetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        margin: 0,
        padding: 0,
        backgroundColor: "#1a1a2e",
        overflow: "hidden",
        width: "100vw",
        height: "100vh",
        position: "fixed",
        top: 0,
        left: 0,
      }}
    >
      {children}
    </div>
  );
}
