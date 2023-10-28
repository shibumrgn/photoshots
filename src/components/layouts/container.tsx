import React from 'react'
import Sidebar from './sidebar';
import NavBar from '../NavBar';
import { Fa500Px } from 'react-icons/fa';

interface IProps {
    alignment?: 'center' | 'justify' | 'left';
    children: JSX.Element | JSX.Element[];
}

const Container = (props: IProps) => {
  return (
    <div className="flex h-full min-h-screen bg-gray-100">
      <main className="flex-grow">
          <NavBar/>
          <div className='p-5 text-gray-500 flex justify-center'>
            {props.children}
          </div>
      </main>
  </div>
  )
}

export default Container