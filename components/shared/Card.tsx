type CardProps = {
  children: JSX.Element | JSX.Element[];
  reverse?: boolean;
  className?: string;
};

function Card({ children }: CardProps) {
  return (
    <div
      className={`card shadow-lg bg-neutral text-neutral-content p-5 mb-2 text-xl lg:text-2xl 2xl:text-3xl`}
    >
      {children}
    </div>
  );
}

export default Card;
