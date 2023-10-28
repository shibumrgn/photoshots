import React from 'react'
import { Fa500Px, FaHome } from 'react-icons/fa'


interface IMenuItemProps {
    iconElement: JSX.Element;
    title: string;
}

const MenuItem = (props: IMenuItemProps) => {
    return (
        <a
            href="#"
            className="px-4 py-2 text-gray-400 hover:text-white flex flex-row items-center gap-2">
                {props.iconElement} Home
        </a>
    )
}

const Sidebar = () => {
  return (
    <aside className="bg-gray-800 text-white w-64 flex-shrink-0">
      <div className="text-center py-4">
        <h1 className='italic text-2xl font-bold mb-5'>Photoshots</h1>
      </div>
      <nav className="py-4">
        <MenuItem
            iconElement={<FaHome/>}
            title='Test'
        />
        
      </nav>
    </aside>
  )
}

export default Sidebar