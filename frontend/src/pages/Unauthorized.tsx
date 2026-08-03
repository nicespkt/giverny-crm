import { useNavigate } from 'react-router-dom';
import { Layout } from '../components/Layout';

export const Unauthorized = () => {
  const navigate = useNavigate();

  return (
    <Layout>
      <div style={{ textAlign: 'center', padding: '4rem 1rem' }}>
        <h1 className="page-title" style={{ marginBottom: '1rem' }}>403 - Unauthorized</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '1.125rem' }}>
          You don't have permission to access this page.
        </p>
        <button onClick={() => navigate('/')} className="btn btn-primary btn-lg">
          Go to Dashboard
        </button>
      </div>
    </Layout>
  );
};
