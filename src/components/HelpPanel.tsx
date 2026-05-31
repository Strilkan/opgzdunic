const STEPS = [
  {
    title: '1. Dodajte radnike',
    text: 'U odjeljku Radnici upišite ime i pritisnite + Dodaj. Jednom dodajte sve članove OPG-a.',
  },
  {
    title: '2. Unesite radne sate',
    text: 'Odaberite datum i broj sati, kliknite na ime radnika, zatim aktivnost (npr. berba, stoka). Po želji dodajte napomenu i pritisnite Spremi unos.',
  },
  {
    title: '3. Pregledajte evidenciju',
    text: 'U Pregledu odaberite mjesec i filtrirajte po radniku (Svi ili jedna osoba). Gore vidite ukupno sati danas i za mjesec.',
  },
  {
    title: '4. Preuzmite arhivu',
    text: 'Gumbi CSV, Excel i Word preuzimaju podatke za odabrani mjesec i filter — spremite datoteku na računalo.',
  },
  {
    title: '5. Google tablica (po želji)',
    text: 'Ako želite kopiju u oblaku, povežite Google račun i tablicu. Nije obavezno — aplikacija radi i bez toga.',
  },
] as const

export function HelpPanel() {
  return (
    <details className="card card--help">
      <summary className="help-summary">
        <span className="help-summary__icon" aria-hidden="true">
          ?
        </span>
        Kako koristiti — kratke upute
      </summary>
      <div className="help-body">
        <p className="help-intro">
          Sve se <strong>automatski sprema</strong> u preglednik dok tipkate. Možete
          zatvoriti stranicu i nastaviti kasnije — podaci ostaju ovdje.
        </p>
        <ol className="help-steps">
          {STEPS.map((step) => (
            <li key={step.title}>
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
        <p className="help-tip">
          <strong>Savjet:</strong> za brisanje krivog unosa u listi pritisnite × desno
          od zapisa.
        </p>
      </div>
    </details>
  )
}
