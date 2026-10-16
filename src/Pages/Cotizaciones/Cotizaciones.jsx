
import { CirclePlus, UserRoundPen, Trash2, CircleCheck, Receipt, Pencil, MailIcon, StickyNote,  List, ChartColumn } from "lucide-react";
import { Link } from "react-router-dom";
import Tabla from "../../components/Tabla";
import { useContext, useState, useRef, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import { AppContext } from "../../context/AppContext";
import Modal from "../../components/Modal";
import clienteAxios from "../../config/axios";
import { formatoMoneda, swalConfig } from "../../config/variables";
import Swal from "sweetalert2";
import { format } from "@formkit/tempo";
import { motion, AnimatePresence } from "framer-motion";
import ErrorLabel from '@/components/UI/ErrorLabel';
import { useForm } from 'react-hook-form';
import get from 'lodash.get';
import ButtonSubmit from "@/components/UI/Buttons/ButtonSubmit";
import FacturacionPreview from "@/Pages/Cotizaciones/FacturacionPreview";
import ComplementoPreview from "@/Pages/Cotizaciones/ComplementoPreview";
import ModalLateral from "@/components/ModalLateral";
import ModalInbox from "@/Pages/Cotizaciones/CotizacionesComponents/ModalInbox";
import { CotizacionesContext } from "@/context/CotizacionesContext";
import ModalAdjuntarCopia from "@/Pages/Cotizaciones/CotizacionesComponents/ModalAdjuntarCopia";
import {tabs} from "@/utils/utils.js"
import { useCachedAjax } from "@/hooks/useCachedAjax";
import { extractErrorMessages } from "@/helpers/extractErrorMessages";

import ReactDOMServer from "react-dom/server";
import { getColumnasCotizaciones } from "./configCotizaciones";

const MotionButton = motion.create(ButtonSubmit);

export default function Cotizaciones() {


    const searchRef = useRef('');        

    const [cotizacion, setCotizacion] = useState({});

    const [selectedRows, setSelectedRows] = useState([]);
    const [listaComplementos, setListaComplementos] = useState([]);

    const [modal, setModal] = useState(false);
    const [modal2, setModal2] = useState(false);
    const [modal3, setModal3] = useState(false);
    const [modalLateral, setModalLateral] = useState(false);
    const [modalInbox, setModalInbox] = useState(false);
    const [modalAdjuntarCopia, setModalAdjuntarCopia] = useState(false);

    const [formData, setFormData] = useState({
        validation_date: format(new Date(), "YYYY-MM-DD"),
    });
    
    const [errors, setErrors] = useState({});

    // React Hook Form setup
    const {register, handleSubmit, setValue } = useForm({
            defaultValues: {
            items: [] 
        }
    });


    
    const tabsMap = Object.fromEntries(tabs.map(t => [t.id, t.label]));


    const columnasCotizaciones = getColumnasCotizaciones({
        renderAcciones: (data) => (
            <div className="">
                    {
                        selectedRows.some(r => r.id === data.id) ?
                            <button className="btn" onClick={(e) => {
                                setSelectedRows([...selectedRows, data])}
                            }>
                                <StickyNote />
                            </button>
                        :
                            <button className="btn btn-secondary" onClick={(e) => {
                                const _selectedRows = selectedRows.filter(r => r.id !== data.id);
                                setSelectedRows(_selectedRows)}
                            }>
                                <StickyNote />
                            </button>
                    }             

            </div>
        )
    });

    const { fetchInbox, activeTab, setActiveTab } = useContext(CotizacionesContext);
    const { tableRef, token, setLoading, pendientes, fetchPendientes,  fetchPendientesEnvio, requestHeader, fetchCustomers, customers, responsables, fetchResponsables } = useContext(AppContext);
    const ajaxRequestFunc = useCachedAjax("invoices", token, tableRef);

    const [reloadKey, setReloadKey] = useState(0);
    const savedFiltersRef = useRef([]);

    const motionProps = {
        initial: { opacity: 0, y: 20 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -20 },
        transition: { duration: 0.3 },
    };


    const recargarTabla = () => {
        tableRef.current.replaceData();
    };

    const handleClickComplemento = () => {
        setModalLateral(false);

        const ocs = new Set(selectedRows.map(r => r.oc));

        const params = new URLSearchParams();

        Array.from(ocs).forEach((oc, i) => {
            params.append(`filter[${i}][field]`, 'oc');
            params.append(`filter[${i}][type]`, '=');
            params.append(`filter[${i}][value]`, oc);
        });

        params.append(`filter[${Array.from(ocs).length}][field]`, 'status');
        params.append(`filter[${Array.from(ocs).length}][type]`, '=');
        params.append(`filter[${Array.from(ocs).length}][value]`, 'complemento');

        clienteAxios.get(`/api/invoices?${params.toString()}`, requestHeader)
            .then(res => {
                const grouped = Object.values(
                    res.data.data.reduce((acc, item) => {
                        const id = item.billing?.id || `no-billing-${item.id}`;
                        const uuid = item.billing?.uuid || null;

                        if (!acc[id]) {
                            acc[id] = {
                                id: id,
                                uuid: uuid,
                                total: 0,
                            };
                        }
                        
                        acc[id].total += parseInt(item.total)*1.16;

                        return acc;
                    }, {})
                );

                setListaComplementos(grouped);  
            })
            .catch(error => {
                console.error("Error fetching data:", error);
                toast.error("Error al cargar los datos para los complementos");
            }); 
            

        
        setModal3(true)
    }

    const handleRowClick = useCallback((e, row) => {
        const data = row?.getData?.();
        setCotizacion(data);

        setFormData(prev => ({
            ...prev,
            validation_date: format(new Date(), "YYYY-MM-DD")
        }));
        setModal(true);
    }, []);


    const handleRowSelectionChanged = useCallback((selectedData) => {
        setSelectedRows(selectedData);
    }, []);

    const validarMismoCentro = () => {
        const multipleCentres = new Set(selectedRows.map(r => r.centre_id)).size > 1;
        if (multipleCentres) {
            Swal.fire({
                title: "Selecciona cotizaciones del mismo Centro de Ventas",
                text: "Solo puedes facturar de manera múltiple a un mismo Centro de Ventas a la vez.",
                icon: "error",
                ...swalConfig(),
            });
            setLoading(false);
            return false;
        }
        return true;
    };


    useEffect(() => {
        // cuando la tabla se “reconstruye”, vuelves a aplicar
        if (tableRef.current && savedFiltersRef.current?.length) {
            tableRef.current.setFilter(savedFiltersRef.current);
        }
    }, [reloadKey]);

    //Esto es para enviar los ids de las facturas seleccionadas al formulario de complemento dinámicamente
    useEffect(() => {
        setValue(
            "items",
            listaComplementos.map(row => ({
            id: row.id,
            amount: ""
            }))
        );
    }, [listaComplementos]);

    async function fetchInvoiceFile() {
        try {
            setLoading(true);
            const res = await clienteAxios.get(`/api/invoices/${cotizacion?.id}/pdf`, requestHeader);

            const pdfUrl = res.data.url;
            window.open(pdfUrl, "_blank");



        } catch (error) {
            console.error("Error fetching data:", error);
            toast.error("Error al descargar el PDF");
        }
        finally {
            setLoading(false);
        }
    }

    async function fetchZipFile(id) {
        try {
            setLoading(true);
            const response = await clienteAxios.get(`/api/billings/${id}`, {
                params: { download: true },
                responseType: "blob",
                ...requestHeader,
            });

            const disposition = response.headers["content-disposition"] || "";
            const match = disposition.match(
                /filename\*=(?:UTF-8|utf-8)''([^;]+)|filename="?([^";]+)"?/i,
            );
            const fileName = decodeURIComponent(match?.[1] || match?.[2] || "SAT.zip");

            const blob = new Blob([response.data], {
                type: "application/zip",
            });

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            let message = "Error al descargar los archivos";
            const data = error.response?.data;
            if (data instanceof Blob) {
                try {
                    message = JSON.parse(await data.text()).error || message;
                } catch {}
            }
            toast.error(message);
        }
        finally {
            setLoading(false);
        }
    }

    const handleSearch = (value) => {
        const table = tableRef.current;
        if (!table) return;

        searchRef.current = value;

        const url = `${import.meta.env.VITE_API_URL}/api/invoices`;
        table.setData(url);
    };

    async function handleEliminarCotizaciones() {

        const result = await Swal.fire({
            title: "¿Estás segur@ de querer eliminar la(s) cotización(es)?",
            text: "Esta acción es irreversible",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, eliminar",
            cancelButtonText: "Cancelar",
            ...swalConfig(true),
        });

        if (result.isConfirmed) {

            try {
                setLoading(true);
                const res = await clienteAxios.delete('/api/invoices',
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                          data: {
                            ids: selectedRows.map(r => r.id), // 👈 aquí mandas los IDs
                        },
                    }
                );

                toast.success("Cotizaciones eliminadas correctamente");
                recargarTabla();

            } catch (error) {
                console.error("Error fetching data:", error);
                toast.error("Error al eliminar las cotizaciones");
            } finally {
                setLoading(false);
                setSelectedRows([]);
            }
        }
    }

    async function handleClickFacturar() {

        if (!validarMismoCentro()) return;  

        fetchInbox(); //Asegurarnos de refrescar la bandeja de entrada
        setModal2(true)
        setErrors({})
        setFormData({...formData, joined:1});
        setModalLateral(false);
    }

    async function handleEnviarCotizaciones(email) {

        
        const result = await Swal.fire({
            title: "¿Estás segur@ de querer enviar la(s) cotización(es)?",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, enviar",
            cancelButtonText: "Cancelar",
            ...swalConfig(true),
        });

        if (result.isConfirmed) {

            try {
                setLoading(true);
                const res = await clienteAxios.post(`/api/invoices/send`, {...formData, invoice_ids: selectedRows.map(r => r.id), email:email }, requestHeader);
                
                toast.success(res.data.message || "Cotizaciones enviadas correctamente");
                recargarTabla();
            } catch (error) {
                const mensaje = error.response?.data?.error || error.response?.data?.message || "Error al enviar las cotizaciones";
                console.error(error);
                toast.error(mensaje);
            } finally {
                setLoading(false);
                setSelectedRows([]);
            }
        }
    }

    async function handleReenviarFacturas() {
        if (!validarMismoCentro()) return;
        
        const result = await Swal.fire({
            title: "¿Estás segur@ de querer reenviar la(s) factur(as)?",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, enviar",
            cancelButtonText: "Cancelar",
            ...swalConfig(true),
        });

        if (result.isConfirmed) {


            try {
                setLoading(true);
                const res = await clienteAxios.post(`/api/invoices/billings/resend`, {invoice_ids: selectedRows.map(r => r.id), }, requestHeader);
                
                toast.success(res.data.message);
                recargarTabla();

            } catch (error) {
                toast.error("Error al enviar las facturas");
            } finally {
                setLoading(false);
                setSelectedRows([]);
            }
        }
    }

    async function handleEliminarCotizacion() {

        const result = await Swal.fire({
            title: "¿Estás segur@ de querer eliminar la cotización?",
            text: "Esta acción es irreversible",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sí, eliminar cotización",
            cancelButtonText: "Cancelar",
            ...swalConfig(true),
        });

        if (result.isConfirmed) {
            setLoading(true);

            try {
                setLoading(true);
                const res = await clienteAxios.delete(`/api/invoices/${cotizacion?.id}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                toast.success("Cotización eliminada correctamente");
                setModal(false);
                setCotizacion({});

                recargarTabla();

            } catch (error) {
                console.error("Error fetching data:", error);
                toast.error("Error al eliminar la cotización");
            } finally {
                setLoading(false);
            }
        }
    }

    async function handleUpdateStatus() {

        try {
            setLoading(true);

            let resultConfirmacion1 = true;


            //Confirmar que no haya otra cotización con el mismo número de OC
            if(activeTab === 'oc' && formData.oc){
                const res = await clienteAxios.get("/api/invoices", {
                    ...requestHeader,
                    params: {
                        filter: [
                            {
                                field: "oc",
                                type: "=",
                                value: formData.oc,
                            },
                        ],
                    },
                });
                

                if (res.data.data.length > 0 && res.data.data[0].id !== cotizacion.id) {
                    resultConfirmacion1 = await Swal.fire({
                        title: "OC duplicada",
                        text: "Ya existe otra cotización con el mismo número de Orden de Compra. ¿Deseas continuar?",
                        icon: "warning",
                        showCancelButton: true,
                        confirmButtonText: "Sí, continuar",
                        cancelButtonText: "Cancelar",
                        ...swalConfig(true),
                    });

                    if (!resultConfirmacion1.isConfirmed) {
                        setLoading(false);
                        return;
                    }
                }
            }

            if (!resultConfirmacion1.isConfirmed) {

                const result = await Swal.fire({
                    title: "¿Estás segur@ de querer actualizar la cotización?",
                    icon: "warning",
                    showCancelButton: true,
                    confirmButtonText: "Sí, actualizar",
                    cancelButtonText: "Cancelar",
                    ...swalConfig(true),
                });

                if (!result.isConfirmed) {
                    setLoading(false);
                    return;
                }
            }


            await clienteAxios.put(`/api/invoices/${cotizacion.id}/update-status`, formData, requestHeader);
            setFormData({});
            setModal(false);
            toast.success("Cotización actualizada correctamente");
            recargarTabla();

        } catch (error) {
            toast.error("Error al actualizar la cotización");

            if (error.response && error.response.data.errors) {
                setErrors(error.response.data.errors);
            }
        } finally {
            setLoading(false);
        }
    }

    const handleFacturar = async (email) => {
        try {
            // 1. Primero valida sin ejecutar
            setLoading(true);
            try {
                await clienteAxios.post(
                    `/api/billings/sat-billing`,
                    {
                        invoice_ids: selectedRows.map(r => r.id),
                        ...formData,
                        dry_run: true, 
                        email:email
                    },
                    requestHeader
                );
            } catch (error) {
                const messages = extractErrorMessages(error);
                console.error("Error al validar la facturación:", messages);
                setErrors(error.response?.data?.errors || {});

                Swal.fire({
                    title: "Error al emitir la(s) factura(s)",
                    text: messages.join("\n"),
                    icon: "error",
                    ...swalConfig(),
                });
                return;
            }
            setLoading(false);

            // 2. Sin errores → confirmar
            const result = await Swal.fire({
                title: "¿Estás segur@ de querer emitir la(s) factura(s)?",
                icon: "warning",
                showCancelButton: true,
                confirmButtonText: "Sí, emitir",
                cancelButtonText: "Cancelar",
                ...swalConfig(true),
                html: ReactDOMServer.renderToString(
                    <FacturacionPreview data={{ cotizaciones: selectedRows, formData }} />
                ),
            });

            if (!result.isConfirmed) return;

            // 3. POST real
            setErrors({});
            setLoading(true);
            const res = await clienteAxios.post(
                `/api/billings/sat-billing`,
                {
                    invoice_ids: selectedRows.map(r => r.id),
                    ...formData,
                    email:email

                },
                requestHeader
            );

            toast.success(res.data.message || "Factura(s) emitida(s) correctamente");
            setModal2(false);
            setModalLateral(false);
            setCotizacion({});
            recargarTabla();
        }   
        catch (error) { 

            if (error.response && error.response.data.errors) {
                setErrors(error.response.data.errors);
                return;
            }
            
            Swal.fire({
                title: "Error al emitir la(s) factura(s)",
                text: error.response.data.error ?? "Asegúrate de haber llenado los campos de Clave de producto y Clave unidad SAT.",
                icon: "error",
                ...swalConfig(),
            });

        } finally {
            setLoading(false);
        }
    }

    const handleComplemento = async (data) => {
        try {
            setLoading(true);

            try {
                await clienteAxios.post(`/api/billings/sat-complement`,
                    {
                        data: data.items,
                        ...formData,
                        dry_run: true,
                    },
                    requestHeader
                );
            } catch (error) {
                setErrors(error.response?.data?.errors || {});
                return;
            } finally {
                setLoading(false);
            }

            const result = await Swal.fire({
                title: "¿Estás segur@ de querer emitir el/los complemento(s)?",
                icon: "warning",
                showCancelButton: true,
                confirmButtonText: "Sí, emitir",
                cancelButtonText: "Cancelar",
                ...swalConfig(true),
                html: ReactDOMServer.renderToString(
                    <ComplementoPreview data={{ cotizaciones: selectedRows, formData }} />
                ),
            });

            if (!result.isConfirmed) return;

            setErrors({});
            setLoading(true);

            const res = await clienteAxios.post(`/api/billings/sat-complement`,
                {
                    data: data.items,
                    ...formData,
                },
                requestHeader
            );

            toast.success(res.data.message || "Complemento(s) emitido(s) correctamente");
            setModal(false);
            setCotizacion({});
            recargarTabla();
            setModal3(false);
        } catch (error) {
            if (error.response?.data?.errors)
                setErrors(error.response.data.errors);

            console.error("Error fetching data:", error);
            toast.error("Error al emitir el/los complemento(s)");
        } finally {
            setLoading(false);
        }
    }
  
    useEffect(() => {
        //Cotizaciones pendientes de terminar
        fetchPendientes();

        //Pendientes de enviar
        fetchPendientesEnvio();

        fetchCustomers();

        fetchInbox();

        fetchResponsables();
    }, []);

    useEffect(()=>{
        if(formData.payment_method === 'PPD' && activeTab === 'factura'){
            setFormData(prevFormData => ({...prevFormData, payment_form: '99'}));
        }

        if(formData.payment_form === '99' && formData.payment_method === 'PUE' && activeTab === 'factura'){
            setFormData(prevFormData => ({...prevFormData, payment_form: ''}));
        }


    }, [formData.payment_method, formData.payment_form, activeTab]);


    // useEffect(()=>{
    //     setSelectedRows([]);
    // }, [activeTab]);

    

    return (
        <div className="relative">
            <h2 className="title-2">Cotizaciones</h2>

            <div className="contenedor-botones gap-4">
                <AnimatePresence mode="wait">
                    <motion.div
                        key="acciones"
                        className="contenedor-botones"
                        {...motionProps}
                    >
                        <Link className="btn" to="/cotizaciones/nueva">
                            <CirclePlus />
                            Crear ordinaria
                        </Link>

                        <Link
                            className="btn btn-secondary relative"
                            to="/cotizaciones/personalizadas"
                        >
                            <UserRoundPen />
                            Personalizadas{" "}
                            <span className="counter">
                                {pendientes?.length}
                            </span>
                        </Link>

                        <Link
                            className="btn btn-secondary"
                            to="/cotizaciones/estadisticas"
                        >
                            <ChartColumn />
                            Estadísticas{" "}
                        </Link>
                    </motion.div>
                </AnimatePresence>
            </div>

            <div>
                <div className="tabs">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => {
                                setActiveTab(tab.id);
                                const filter = [
                                    "status",
                                    "=",
                                    tab.id === "todas" ? "" : tab.id,
                                ];
                                tableRef.current.setFilter(...filter);
                            }}
                            className={
                                activeTab === tab.id || tab.active
                                    ? "tab active"
                                    : "tab"
                            }
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                <input
                    type="text"
                    placeholder="Búsqueda global"
                    onChange={(e) => handleSearch(e.target.value)}
                    className="my-2"
                />

                <Tabla
                    key={reloadKey}
                    className="custom-table"
                    columns={columnasCotizaciones}
                    ref={tableRef}
                    layout="fitColumns"
                    options={{
                        // selectable: true,
                        selectablePersistence: true,
                        pagination: true, //enable pagination
                        paginationMode: "remote", //enable remote pagination
                        ajaxURL: `${import.meta.env.VITE_API_URL}/api/invoices`,
                        ajaxRequestFunc,
                        ajaxParams: () => ({
                            search: searchRef.current ?? "",
                        }),
                        filterMode: "remote",
                    }}
                    onRowClick={handleRowClick}
                    onSelectionChange={handleRowSelectionChanged}
                />
            </div>

            <Modal isOpen={modal} onClose={() => setModal(false)}>
                <h2 className="title-3">{cotizacion?.invoice_number} {cotizacion?.is_budget ? "(Presupuesto)" : ""}</h2>
                <div className="flex flex-col gap-3 pl-2">
                    {activeTab === "oc" && (
                        <div className="text">
                            <span className="label-modal">
                                Número de Orden de Compra
                            </span>{" "}
                            <div className="flex gap-1 mt-1 items-center">
                                <input
                                    type="text"
                                    className="input"
                                    placeholder="Ingresa el número de Orden de Compra"
                                    value={formData.oc || ""}
                                    onChange={(e) =>
                                        setFormData({
                                            ...formData,
                                            oc: e.target.value,
                                        })
                                    }
                                    autoFocus
                                />
                                <button
                                    className="btn w-11 h-9"
                                    onClick={handleUpdateStatus}
                                >
                                    <CircleCheck />
                                </button>
                            </div>
                            <ErrorLabel>{errors?.oc}</ErrorLabel>
                        </div>
                    )}

                    {activeTab === "f" && (
                        <>
                            <div className="text">
                                <span className="label-modal">
                                    Número de recibo (F)
                                </span>{" "}
                                <div className="mt-2">
                                    <input
                                        type="text"
                                        className="input"
                                        placeholder="Ingresa el número de recibo (F)"
                                        value={formData.f_receipt || ""}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                f_receipt: e.target.value,
                                            })
                                        }
                                        autoFocus
                                    />
                                    <ErrorLabel>{errors?.f_receipt}</ErrorLabel>
                                </div>
                            </div>

                            <div className="text">
                                <span className="label-modal">
                                    Fecha de validación
                                </span>{" "}
                                <div className="mt-2">
                                    <input
                                        type="date"
                                        className="input"
                                        placeholder="Fecha de validación"
                                        value={formData.validation_date || ""}
                                        onChange={(e) =>
                                            setFormData({
                                                ...formData,
                                                validation_date: e.target.value,
                                            })
                                        }
                                    />
                                    <ErrorLabel>
                                        {errors?.validation_date}
                                    </ErrorLabel>
                                </div>
                            </div>

                            <div className="flex justify-end">
                                <button
                                    className="btn w-11 h-9"
                                    onClick={handleUpdateStatus}
                                >
                                    <CircleCheck />
                                </button>
                            </div>
                        </>
                    )}

                    <div className="text">
                        <span className="label-modal">Centro de ventas</span>{" "}
                        <p>{cotizacion?.centre}</p>
                    </div>

                    <div className="text">
                        <span className="label-modal">Destinatario</span>{" "}
                        <p>{cotizacion?.responsible?.name}</p>
                    </div>

                    <div className="text">
                        <span className="label-modal">Fecha de cotización</span>{" "}
                        <p>{format(cotizacion?.date, "DD/MM/YYYY")}</p>
                    </div>

                    {cotizacion?.billing?.date && (
                        <div className="text">
                            <span className="label-modal">
                                Fecha de facturación
                            </span>{" "}
                            <p>
                                {format(cotizacion?.billing.date, "DD/MM/YYYY")}
                            </p>
                        </div>
                    )}

                    {cotizacion?.validation_date && (
                        <div className="text">
                            <span className="label-modal">
                                Fecha de validación
                            </span>{" "}
                            <p>
                                {format(
                                    cotizacion?.validation_date,
                                    "DD/MM/YYYY",
                                )}
                            </p>
                        </div>
                    )}

                    {cotizacion?.services && (
                        <div className="text">
                            <span className="label-modal">Servicios</span>{" "}
                            <p>{cotizacion?.services}</p>
                        </div>
                    )}

                    {cotizacion?.oc && (
                        <div className="text">
                            <span className="label-modal">
                                No. de orden de compra
                            </span>{" "}
                            <p>{cotizacion?.oc}</p>
                        </div>
                    )}

                    {cotizacion?.uuid && (
                        <div className="text">
                            <span className="label-modal">Folio fiscal</span>{" "}
                            <p>{cotizacion?.uuid}</p>
                        </div>
                    )}

                    {cotizacion?.f_receipt && (
                        <div className="text">
                            <span className="label-modal">Número de F</span>{" "}
                            <p>{cotizacion?.f_receipt}</p>
                        </div>
                    )}

                    <div className="text">
                        <span className="label-modal">Monto total</span>{" "}
                        <p>{formatoMoneda.format(cotizacion?.total)}</p>
                    </div>

                    <div className="text">
                        <span className="label-modal">
                            Archivo de cotización
                        </span>{" "}
                        <button
                            className="underline cursor-pointer py-1"
                            onClick={fetchInvoiceFile}
                        >
                            Ver pdf 📄
                        </button>
                    </div>

                    <div className="text">
                        <span className="label-modal">Estatus</span>{" "}
                        <p>{tabsMap[cotizacion.status] || cotizacion.status}</p>
                    </div>

                    {cotizacion?.billing?.pdf_path && (
                        <div className="text">
                            <span className="label-modal">Factura</span>{" "}
                            <button
                                className="underline cursor-pointer py-1"
                                onClick={() =>
                                    fetchZipFile(cotizacion.billing.id)
                                }
                            >
                                Descargar archivos 📄
                            </button>
                        </div>
                    )}

                    {cotizacion?.complements?.map((complement, index) => (
                        <div className="text" key={index}>
                            <span className="label-modal">
                                Complemento {index + 1}
                            </span>{" "}
                            <button
                                className="underline cursor-pointer py-1"
                                onClick={() => fetchZipFile(complement.id)}
                            >
                                Descargar archivos 📄
                            </button>
                        </div>
                    ))}

                    {cotizacion?.internal_commentary && (
                        <div className="text">
                            <span className="label-modal">
                                Comentarios internos
                            </span>{" "}
                            <p>{cotizacion?.internal_commentary}</p>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 w-full">
                        {activeTab !== "factura" &&
                            activeTab !== "f" &&
                            activeTab != "complemento" && (
                                <button
                                    className="btn btn-danger"
                                    onClick={handleEliminarCotizacion}
                                >
                                    <Trash2 />
                                    Eliminar
                                </button>
                            )}

                        {
                            // (cotizacion.status === 'envio' || cotizacion.status === 'oc') &&

                            <>
                                {!cotizacion.is_custom ? (
                                    <Link
                                        className="btn btn-secondary"
                                        to={`/cotizaciones/editar/${cotizacion?.id}`}
                                    >
                                        <Pencil />
                                        Editar
                                    </Link>
                                ) : (
                                    <Link
                                        className="btn btn-secondary"
                                        to={`/cotizaciones/personalizadas/${cotizacion?.id}`}
                                    >
                                        <Pencil />
                                        Editar
                                    </Link>
                                )}
                            </>
                        }

                        {(() => {
                            const isSelected = selectedRows.some(
                                (r) => r.id === cotizacion.id,
                            );
                            return (
                                <button
                                    className={`btn ${isSelected ? "btn-secondary" : ""}`}
                                    onClick={() => {
                                        setSelectedRows((prev) =>
                                            isSelected
                                                ? prev.filter(
                                                      (r) =>
                                                          r.id !==
                                                          cotizacion.id,
                                                  )
                                                : [...prev, cotizacion],
                                        );
                                        setModal(false);

                                        setModalLateral(true);
                                    }}
                                >
                                    <StickyNote />
                                    {isSelected
                                        ? "Quitar de la lista"
                                        : "Añadir a la lista"}
                                </button>
                            );
                        })()}
                    </div>
                </div>
            </Modal>

            <Modal isOpen={modal2} onClose={() => setModal2(false)}>
                <h2 className="title-3">Ingresa los siguientes datos</h2>
                <div className="">
                    <label className="label" htmlFor="payment_form">
                        Forma de pago:
                    </label>
                    <select
                        id="payment_form"
                        value={formData.payment_form || ""}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                payment_form: e.target.value,
                            })
                        }
                        disabled={formData.payment_method === "PPD"}
                        autoFocus
                    >
                        <option value="" disabled>
                            Selecciona una opción
                        </option>
                        <option value="01">Efectivo</option>
                        <option value="03">
                            Transferencia electrónica de fondos
                        </option>
                        <option value="99">Por definir</option>
                    </select>
                    <ErrorLabel>{errors.payment_form}</ErrorLabel>

                    <label className="label" htmlFor="payment_method">
                        Método de pago:
                    </label>
                    <select
                        id="payment_method"
                        value={formData.payment_method || ""}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                payment_method: e.target.value,
                            })
                        }
                    >
                        <option value="">Selecciona una opción</option>
                        <option value="PUE">
                            (PUE) Pago en una sola exhibición
                        </option>
                        <option value="PPD">
                            (PPD) Pago en parcialidades o diferido
                        </option>
                    </select>
                    <ErrorLabel>{errors.payment_method}</ErrorLabel>

                    {selectedRows.length > 1 && (
                        <>
                            <label className="label">Forma de facturar</label>
                            <div className="pl-2">
                                <label
                                    htmlFor="joined"
                                    className="text text-sm flex gap-1 mt-0"
                                    onClick={() =>
                                        setFormData({ ...formData, joined: 1 })
                                    }
                                >
                                    <input
                                        type="radio"
                                        name="joined"
                                        id="joined"
                                        value={1}
                                        defaultChecked
                                    />
                                    <span className="bre">
                                        Facturar de manera conjunta (una factura
                                        por todas las cotizaciones)
                                    </span>
                                </label>

                                <label
                                    htmlFor="not-joined"
                                    className="text text-sm flex gap-1 mt-0"
                                    onClick={() =>
                                        setFormData({ ...formData, joined: 0 })
                                    }
                                >
                                    <input
                                        type="radio"
                                        name="joined"
                                        id="not-joined"
                                        value={0}
                                    />
                                    <span className="bre">
                                        Facturar de manera individual (una
                                        factura por cada cotización)
                                    </span>
                                </label>
                            </div>
                            <ErrorLabel>{errors.joined}</ErrorLabel>
                        </>
                    )}

                    <ErrorLabel>{errors.product_key}</ErrorLabel>
                    <ErrorLabel>{errors.sat_unit_key}</ErrorLabel>
                    <ErrorLabel>{errors.customer}</ErrorLabel>
                    <ErrorLabel>{errors.error}</ErrorLabel>

                    <div className="contenedor-botones">
                        <ButtonSubmit
                            onClick={() => {
                                setModalLateral(false);
                                setModal2(false);
                                // setModalInbox(true)
                                setModalAdjuntarCopia(true);
                            }}
                            icon={<CircleCheck />}
                        >
                            Aceptar
                        </ButtonSubmit>
                    </div>
                </div>
            </Modal>

            {/* Modal para pedir datos de complemento */}
            <Modal isOpen={modal3} onClose={() => setModal3(false)}>
                <h2 className="title-3">Ingresa los siguientes datos</h2>
                <form className="" onSubmit={handleSubmit(handleComplemento)}>
                    <label className="label" htmlFor="payment_form">
                        Forma de pago:
                    </label>
                    <select
                        id="payment_form"
                        value={formData.payment_form}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                payment_form: e.target.value,
                            })
                        }
                        autoFocus
                    >
                        <option value="">Selecciona una opción</option>
                        <option value="01">Efectivo</option>
                        <option value="03">
                            Transferencia electrónica de fondos
                        </option>
                    </select>
                    <ErrorLabel>{errors.payment_form}</ErrorLabel>

                    <label className="label" htmlFor="payment_date">
                        Fecha de pago
                    </label>
                    <input
                        type="date"
                        className="input"
                        id="payment_date"
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                payment_date: e.target.value,
                            })
                        }
                    />
                    <ErrorLabel>{errors.payment_date}</ErrorLabel>

                    <label className="label" htmlFor="customer">
                        Cliente fiscal
                    </label>
                    <select
                        id="customer"
                        value={formData.customer_id || ''}
                        onChange={(e) =>
                            setFormData({
                                ...formData,
                                customer_id: e.target.value,
                            })
                        }
                    >
                        <option value="" disabled>
                            Selecciona una opción
                        </option>
                        {customers.map((customer) => (
                            <option key={customer.id} value={customer.id}>
                                {customer.legal_name}
                            </option>
                        ))}
                    </select>
                    <ErrorLabel>{errors.customer_id}</ErrorLabel>
                    {listaComplementos.map((row, index) => (
                        <>
                            <label className="label" htmlFor={row.id}>
                                Importe de pago de{" "}
                                {row.uuid.substring(0, 8) + "..."} (
                                {formatoMoneda.format(row.total)})
                            </label>
                            <input
                                {...register(`items.${index}.amount`)}
                                id={row.id}
                                type="number"
                                className="input"
                                placeholder="Importe de pago"
                                min="1"
                            />
                            <ErrorLabel>
                                {get(errors, `data.${index}.amount`)}
                            </ErrorLabel>
                        </>
                    ))}

                    <div className="contenedor-botones">
                        <ButtonSubmit
                            type="submit"
                            onClick={handleSubmit(handleComplemento)}
                            icon={<CircleCheck />}
                        >
                            Aceptar
                        </ButtonSubmit>
                    </div>
                </form>
            </Modal>

            <ModalLateral
                isOpen={modalLateral}
                onClose={() => setModalLateral(false)}
            >
                <h2 className="title-3">Lista de cotizaciones seleccionadas</h2>

                <div className="flex flex-col gap-2">
                    {selectedRows.map((cot, index) => (
                        <div key={index} className="card m-0 text relative">
                            <button
                                className="cursor-pointer absolute top-0 right-2"
                                onClick={() => {
                                    setSelectedRows((prev) =>
                                        prev.filter((r) => r.id !== cot.id),
                                    );
                                    if (selectedRows.length === 1) {
                                        setModalLateral(false);
                                    }
                                }}
                            >
                                x
                            </button>

                            <p>
                                <span className="font-bold">
                                    Número de cotización:
                                </span>{" "}
                                {cot.invoice_number}
                            </p>
                            <p>
                                <span className="font-bold">Centro:</span>{" "}
                                {cot.centre}
                            </p>
                            <p>
                                <span className="font-bold">
                                    Fecha de cotización:
                                </span>{" "}
                                {format(cot.date, "DD/MM/YYYY")}
                            </p>
                            <p>
                                <span className="font-bold">Monto total:</span>{" "}
                                {formatoMoneda.format(cot.total)}
                            </p>
                            <p>
                                <span className="font-bold">Servicios:</span>{" "}
                                {cot.services}
                            </p>
                            <p>
                                <span className="font-bold">Estatus:</span>{" "}
                                {tabsMap[cot.status] || cot.status}
                            </p>
                        </div>
                    ))}

                    <div className="contenedor-botones">
                        {selectedRows.length > 0 && (
                            <motion.div
                                key="acciones"
                                className="contenedor-botones"
                                {...motionProps}
                            >
                                {selectedRows.every(
                                    (row) =>
                                        row.status === "envio" ||
                                        row.status === "oc" ||
                                        row.status === "factura",
                                ) && (
                                    <motion.button
                                        className="btn btn-danger"
                                        onClick={handleEliminarCotizaciones}
                                        {...motionProps}
                                    >
                                        <Trash2 />
                                        Eliminar permanentemente
                                    </motion.button>
                                )}

                                {selectedRows.every(
                                    (row) => row.status === "f",
                                ) && (
                                    <MotionButton
                                        onClick={handleReenviarFacturas}
                                        icon={<MailIcon />}
                                        {...motionProps}
                                    >
                                        Reenviar facturas
                                    </MotionButton>
                                )}

                                {selectedRows.every(
                                    (row) =>
                                        row.status === "envio" ||
                                        row.status === "oc",
                                ) && (
                                    <MotionButton
                                        onClick={() =>
                                            setModalAdjuntarCopia(true)
                                        }
                                        icon={<MailIcon />}
                                        {...motionProps}
                                    >
                                        Enviar
                                    </MotionButton>
                                )}

                                {selectedRows.every(
                                    (row) => row.status === "factura",
                                ) && (
                                    <motion.button
                                        className="btn"
                                        onClick={handleClickFacturar}
                                        {...motionProps}
                                    >
                                        <>
                                            <MailIcon />
                                            Facturar y enviar
                                        </>
                                    </motion.button>
                                )}
                                {selectedRows.every(
                                    (row) => row.status === "complemento",
                                ) && (
                                    <motion.button
                                        className="btn"
                                        onClick={handleClickComplemento}
                                        {...motionProps}
                                    >
                                        <>
                                            <Receipt />
                                            Emitir complemento
                                        </>
                                    </motion.button>
                                )}
                            </motion.div>
                        )}
                    </div>
                </div>
            </ModalLateral>

            <ModalInbox
                isOpen={modalInbox}
                onClose={() => setModalInbox(false)}
                onSelectEmail={(email) => {
                    setModalInbox(false);
                    console.log(email);

                    if (activeTab === "factura") handleFacturar(email);
                    else handleEnviarCotizaciones(email);
                }}
            />

            <ModalAdjuntarCopia
                isOpen={modalAdjuntarCopia}
                onClose={() => setModalAdjuntarCopia(false)}
                responsables={responsables}
                setFormData={setFormData}
                formData={formData}
                onContinue={() => {
                    setModalAdjuntarCopia(false);
                    setModalInbox(true);
                }}
            />

            {selectedRows.length > 0 && !modalLateral && (
                <button
                    className=" btn !w-auto rounded-full bg-blue-600 text-white p-4 fixed bottom-10 right-10 z-50"
                    onClick={() => {
                        setModalLateral(true);
                    }}
                >
                    <List />
                    <span className="counter">{selectedRows?.length}</span>
                </button>
            )}
        </div>
    );
}
