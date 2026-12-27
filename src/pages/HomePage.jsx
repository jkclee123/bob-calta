import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import programsData from '../data/programs/index.js';
import InlineText from '../components/InlineText';
import './HomePage.css';

const HomePage = () => {
  const gridRef = useRef(null);

  useEffect(() => {
    const cards = gridRef.current?.querySelectorAll('.program-card-link');
    if (!cards) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="home-page">
      {/* Banner Card */}
      <section className="banner-section">
        <div className="container">
          <h1 className="banner-title">Casio fx-50FH II 計數機程式集</h1>
        </div>
      </section>

      {/* Programs Grid */}
      <section className="programs-section">
        <div className="container">
          <div className="programs-grid" ref={gridRef}>
            {Object.values(programsData).map((program) => (
              <Link
                key={program.id}
                to={`/program/${program.id}`}
                className="program-card-link"
              >
                <div className="program-card">
                  <picture>
                    {program.imageSet?.webp && <source type="image/webp" srcSet={program.imageSet.webp} />}
                    {program.imageSet?.png && <source type="image/png" srcSet={program.imageSet.png} />}
                    <img
                      src={program.image}
                      alt=""
                      className="program-card-image"
                    />
                  </picture>
                  <div className="program-card-content">
                    <h2 className="program-card-title">{program.name}</h2>
                    <p className="program-card-description"><InlineText text={program.description} /></p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
