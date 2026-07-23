import { ClienteNuevoEnvioForm } from "@/components/cliente/cliente-nuevo-envio-form";
import { PageHeader } from "@/components/admin/page-header";

export default function ClienteNuevoEnvioPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Nuevo envío"
        description="Cargá destinatario y dirección. Lo vemos y lo asignamos."
      />
      <div className="surface-card p-5">
        <ClienteNuevoEnvioForm />
      </div>
    </div>
  );
}
