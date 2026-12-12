
import React, { useState, useContext, useEffect } from "react";
import {
  Users,
  FileText,
  HardDrive,
  ListChecks,
  Menu,
  X,
  LogOut,
  Shield,
  Settings,
} from "lucide-react";

import { AuthContext } from "../authContext/AuthContext";
import UserProfileModal from "./UserProfileModal";
import companyLogo from "../assets/logo.jpg";

export default function Sidebar({ currentTab, setCurrentTab }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const { logoutUser, user, updateUser } = useContext(AuthContext);

  const isAdmin =
    user?.role === "ADMIN" || user?.is_superuser;

  const baseMenuItems = [
    { id: "clientes", label: "Clientes", icon: Users },
    {
      id: "equipamentos",
      label: "Equipamentos / Sistemas",
      icon: HardDrive,
    },
    {
      id: "checklists",
      label: "Modelos de Checklist",
      icon: ListChecks,
    },
    {
      id: "os",
      label: "Ordens de Serviço",
      icon: FileText,
    },
  ];

  const handleTabClick = (id) => {
    setCurrentTab(id);
    setIsOpen(false);
  };

  const handleProfileClick = () => {
    setIsOpen(false);
    setIsProfileOpen(true);
  };

  const userInitial = user?.username
    ? user.username.charAt(0).toUpperCase()
    : "U";

  // Fechar menu com a tecla ESC
  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <>
      {/* BOTÃO HAMBÚRGUER - MOBILE */}
      <div className="md:hidden fixed top-3 left-3 z-[60]">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? "Fechar menu" : "Abrir menu"}
          aria-expanded={isOpen}
          aria-controls="main-sidebar"
          className="w-11 h-11 flex items-center justify-center
          bg-[#151c24] text-white rounded-xl
          border border-slate-700 shadow-lg
          active:scale-95 transition-transform"
        >
          {isOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {/* OVERLAY MOBILE */}
      {isOpen && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setIsOpen(false)}
          className="md:hidden fixed inset-0 z-40
          bg-black/60 backdrop-blur-[2px]"
        />
      )}

      {/* SIDEBAR PRINCIPAL */}
      <aside
        id="main-sidebar"
        aria-label="Navegação principal"
        aria-hidden={!isOpen && undefined}
        className={`
          fixed md:relative
          inset-y-0 left-0
          z-50 md:z-auto
          h-dvh md:h-screen
          w-[min(18rem,85vw)] md:w-64
          bg-black text-slate-300
          flex flex-col justify-between
          p-4 border-r border-neutral-900
          shrink-0
          transition-transform duration-300 ease-in-out
          ${
            isOpen
              ? "translate-x-0"
              : "-translate-x-full md:translate-x-0"
          }
        `}
      >
        {/* CONTEÚDO PRINCIPAL COM SCROLL */}
        <div className="flex-1 overflow-y-auto min-h-0 pr-1 custom-scrollbar space-y-6">

          {/* LOGO E IDENTIDADE */}
          <div className="flex items-center justify-between px-2 pt-2 md:pt-0">

            <div className="flex items-center gap-3">
              <img
                src={companyLogo}
                className="logo-img"
                style={{ maxHeight: "55px" }}
                alt="Logo da empresa"
              />

              <div>
                <h1 className="font-bold text-white text-base leading-tight">
                  CARVALHO
                </h1>

                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  SECURITY FIRE
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Fechar menu"
              className="md:hidden w-9 h-9 flex items-center justify-center
              text-slate-400 hover:text-white
              hover:bg-slate-800 rounded-lg transition"
            >
              <X size={20} />
            </button>
          </div>

          {/* ÁREA ADMINISTRATIVA */}
          {isAdmin && (
            <div>
              <p className="text-[10px] uppercase tracking-wider
              font-semibold text-amber-500/80 mb-2 px-2">
                Acesso Gerencial
              </p>

              <button
                type="button"
                onClick={() => handleTabClick("admin")}
                className={`
                  w-full flex items-center p-3 rounded-xl
                  border transition-all duration-200
                  ${
                    currentTab === "admin"
                      ? "bg-amber-500/15 border-amber-500/60 text-amber-400 shadow-lg shadow-amber-500/5"
                      : "bg-[#1e2732]/80 border-slate-700/60 text-slate-300 hover:bg-[#1e2732] hover:border-amber-500/40 hover:text-white"
                  }
                `}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`
                      p-2 rounded-lg
                      ${
                        currentTab === "admin"
                          ? "bg-amber-500/20 text-amber-400"
                          : "bg-slate-800 text-amber-500"
                      }
                    `}
                  >
                    <Shield size={18} />
                  </div>

                  <div className="text-left">
                    <p className="text-xs font-bold leading-tight">
                      Administração
                    </p>

                    <p className="text-[10px] text-slate-400">
                      Painel de Controlo
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* MENU PRINCIPAL */}
          <div>
            {isAdmin && (
              <p className="text-[10px] uppercase tracking-wider
              font-semibold text-slate-500 mb-2 px-2">
                Módulos
              </p>
            )}

            <nav className="space-y-1.5">
              {baseMenuItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`
                      w-full flex items-center gap-3
                      px-3 py-3 md:py-2.5
                      rounded-lg text-xs font-medium
                      transition-all duration-200
                      ${
                        isActive
                          ? "bg-amber-500/10 text-amber-500 border-l-2 border-amber-500"
                          : "text-slate-400 hover:bg-[#1e2732] hover:text-slate-200"
                      }
                    `}
                  >
                    <Icon
                      size={18}
                      className={isActive ? "text-amber-500" : ""}
                    />

                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* RODAPÉ FIXO */}
        <div className="pt-4 border-t border-slate-800 space-y-3 shrink-0">

          {/* PERFIL DO UTILIZADOR */}
          <button
            type="button"
            onClick={handleProfileClick}
            className="w-full flex items-center justify-between
            px-3 py-3 bg-[#1e2732]/50 hover:bg-[#1e2732]
            rounded-xl cursor-pointer transition
            border border-transparent hover:border-amber-500/30 group
            text-left"
          >
            <div className="flex items-center gap-3 overflow-hidden">

              <div className="w-10 h-10 bg-amber-500/20
              border border-amber-500/40 rounded-full
              flex items-center justify-center font-bold
              text-amber-400 text-base shrink-0">
                {userInitial}
              </div>

              <div className="overflow-hidden">
                <p className="text-xs font-bold text-white truncate">
                  {user?.first_name || user?.username || "Utilizador"}
                </p>

                <p className="text-xs text-slate-400 truncate">
                  {user?.email || "Editar perfil"}
                </p>
              </div>
            </div>

            <Settings
              size={16}
              className="text-slate-500 group-hover:text-amber-400 transition shrink-0"
            />
          </button>

          {/* SAIR DA CONTA */}
          <button
            type="button"
            onClick={logoutUser}
            className="w-full flex items-center gap-3
            px-3 py-3 rounded-lg text-sm font-medium
            text-red-400 hover:bg-red-500/10 transition"
          >
            <LogOut size={18} />
            <span>Sair da conta</span>
          </button>
        </div>
      </aside>

      {/* MODAL DE PERFIL */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        onProfileUpdated={(updatedData) => {
          updateUser({
            first_name: updatedData.first_name,
            last_name: updatedData.last_name,
            email: updatedData.email,
          });
        }}
      />
    </>
  );
}
