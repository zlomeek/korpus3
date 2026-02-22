import Link from "next/link";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className="container">
      <div style={{ textAlign: "center", marginTop: "4rem" }}>
        <h1 className="title">Kalkulator Korpusów Meblowych</h1>
        <p>Proste narzędzie do wyceny szafek.</p>
        <Link href="/cabinets" className="btn btn-primary" style={{ display: 'inline-block', marginTop: '1rem', textDecoration: 'none' }}>
          Przejdź do kalkulatora
        </Link>
      </div>
    </main>
  );
}
