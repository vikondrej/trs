import { useEffect } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { requestPersistence } from './data/db'
import Catalog from './pages/Catalog'
import PlantDetail from './pages/PlantDetail'
import PlantForm from './pages/PlantForm'
import Beds from './pages/Beds'
import BedEditor from './pages/BedEditor'
import Settings from './pages/Settings'
import { IconLibrary, IconPlanner, IconSettings } from './components/Icons'

export default function App() {
  useEffect(() => {
    requestPersistence()
  }, [])

  return (
    <HashRouter>
      <div className="app">
        <main>
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/rostlina/nova" element={<PlantForm />} />
            <Route path="/rostlina/:id" element={<PlantDetail />} />
            <Route path="/rostlina/:id/upravit" element={<PlantForm />} />
            <Route path="/zahony" element={<Beds />} />
            <Route path="/zahony/:id" element={<BedEditor />} />
            <Route path="/nastaveni" element={<Settings />} />
          </Routes>
        </main>
        <nav className="tabbar">
          <NavLink to="/" end>
            <span className="badge"><IconLibrary /></span>
            Knihovna
          </NavLink>
          <NavLink to="/zahony">
            <span className="badge"><IconPlanner /></span>
            Plánovač
          </NavLink>
          <NavLink to="/nastaveni">
            <span className="badge"><IconSettings /></span>
            Nastavení
          </NavLink>
        </nav>
      </div>
    </HashRouter>
  )
}
