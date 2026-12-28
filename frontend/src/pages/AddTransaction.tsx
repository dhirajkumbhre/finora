import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorState, PageHeader, Spinner } from '@/components/common';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import { Card } from '@/components/ui/card';
import { useTransaction } from '@/hooks/useData';
import type { TxType } from '@/types';

/** Used for both /transactions/new and /transactions/:id/edit. */
export default function AddTransaction() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [params] = useSearchParams();
  const existing = useTransaction(id);
  const defaultType: TxType = params.get('type') === 'income' ? 'income' : 'expense';

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={id ? 'Edit transaction' : 'Add transaction'} description={id ? 'Update the details below.' : 'Record an expense or income. It updates your balances, budgets and reports instantly.'} />
      <Card className="p-5 sm:p-6">
        {id && existing.isLoading ? <div className="flex justify-center py-10"><Spinner className="text-primary" /></div>
          : id && (existing.isError || !existing.data) ? <ErrorState message="This transaction could not be found." />
          : <TransactionForm initial={id ? existing.data : undefined} defaultType={defaultType} onDone={() => navigate('/transactions')} onCancel={() => navigate(-1)} />}
      </Card>
    </div>
  );
}
