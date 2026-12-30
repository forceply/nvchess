type CardProps = {
  children: JSX.Element | JSX.Element[];
  reverse?: boolean;
  className?: string;
};

function Card({ children }: CardProps) {
  return (
    <div
      className={`nv-card`}
    >
      {children}
    </div>
  );
}

export default Card;
